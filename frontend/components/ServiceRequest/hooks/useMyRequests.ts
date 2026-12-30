import { useCallback, useEffect, useRef, useState } from "react";
import Cookies from "js-cookie";
import axios from "axios";
import type {
  ClientOrderItem,
  SpecialistOrderItem,
  SpecialistProfileSummary,
} from "@/helper/types/serviceRequest";

const ACTIVE_POLL_INTERVAL_MS = 20_000;
const IDLE_SPECIALIST_POLL_INTERVAL_MS = 60_000;

export function useMyRequests(fallbackError: string) {
  const [asClient, setAsClient] = useState<ClientOrderItem[]>([]);
  const [asSpecialist, setAsSpecialist] = useState<SpecialistOrderItem[]>([]);
  const [specialistProfiles, setSpecialistProfiles] = useState<
    SpecialistProfileSummary[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"client" | "specialist">("client");

  const tabInitialized = useRef(false);
  const inFlightRef = useRef(false);

  const loadData = useCallback(async () => {
    const token = Cookies.get("accessToken");
    if (!token) {
      setLoading(false);
      return;
    }

    if (inFlightRef.current) return;
    inFlightRef.current = true;

    try {
      setErrorMsg(null);
      const { getMyServiceRequests } =
        await import("@/helper/api/serviceRequestApi");
      const data = await getMyServiceRequests(token);
      const clientItems: ClientOrderItem[] = data.asClient || [];
      const specItems: SpecialistOrderItem[] = data.asSpecialist || [];

      setAsClient(clientItems);
      setAsSpecialist(specItems);
      setSpecialistProfiles(data.specialistProfiles || []);

      if (!tabInitialized.current) {
        if (clientItems.length === 0 && specItems.length > 0) {
          setActiveTab("specialist");
        }
        tabInitialized.current = true;
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setErrorMsg(err.response?.data?.message || fallbackError);
      } else {
        setErrorMsg(fallbackError);
      }
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, [fallbackError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const hasActiveRequests =
    asClient.some((r) =>
      ["searching", "accepted", "in_progress"].includes(r.status),
    ) ||
    asSpecialist.some(
      (r) => r.myOutcome === "pending" || r.myOutcome === "accepted",
    );

  const isSpecialist = specialistProfiles.length > 0;
  const pollIntervalMs = hasActiveRequests
    ? ACTIVE_POLL_INTERVAL_MS
    : isSpecialist
      ? IDLE_SPECIALIST_POLL_INTERVAL_MS
      : null;

  useEffect(() => {
    if (!pollIntervalMs) return;

    let timerId: number | undefined;
    let cancelled = false;

    const scheduleNext = () => {
      timerId = window.setTimeout(async () => {
        if (cancelled) return;
        if (document.visibilityState === "visible") {
          await loadData();
        }
        if (!cancelled) {
          scheduleNext();
        }
      }, pollIntervalMs);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadData();
      }
    };

    scheduleNext();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [pollIntervalMs, loadData]);

  return {
    asClient,
    asSpecialist,
    specialistProfiles,
    loading,
    errorMsg,
    setErrorMsg,
    activeTab,
    setActiveTab,
    loadData,
  };
}
