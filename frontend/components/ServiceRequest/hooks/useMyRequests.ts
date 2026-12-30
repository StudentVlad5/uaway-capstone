import { useCallback, useEffect, useState } from "react";
import Cookies from "js-cookie";
import axios from "axios";
import type {
  ClientOrderItem,
  SpecialistOrderItem,
  SpecialistProfileSummary,
} from "@/helper/types/serviceRequest";

const POLL_INTERVAL_MS = 20_000;

export function useMyRequests(fallbackError: string) {
  const [asClient, setAsClient] = useState<ClientOrderItem[]>([]);
  const [asSpecialist, setAsSpecialist] = useState<SpecialistOrderItem[]>([]);
  const [specialistProfiles, setSpecialistProfiles] = useState<
    SpecialistProfileSummary[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"client" | "specialist">("client");
  const [tabInitialized, setTabInitialized] = useState(false);

  const loadData = useCallback(async () => {
    const token = Cookies.get("accessToken");
    if (!token) {
      setLoading(false);
      return;
    }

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

      if (!tabInitialized) {
        if (clientItems.length === 0 && specItems.length > 0) {
          setActiveTab("specialist");
        }
        setTabInitialized(true);
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setErrorMsg(err.response?.data?.message || fallbackError);
      } else {
        setErrorMsg(fallbackError);
      }
    } finally {
      setLoading(false);
    }
  }, [fallbackError, tabInitialized]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Adaptive polling: refresh every 20s only while active requests exist and tab is visible
  const hasActiveRequests =
    asClient.some((r) =>
      ["searching", "accepted", "in_progress"].includes(r.status),
    ) ||
    asSpecialist.some(
      (r) => r.myOutcome === "pending" || r.myOutcome === "accepted",
    );

  useEffect(() => {
    if (!hasActiveRequests) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadData();
      }
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [hasActiveRequests, loadData]);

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
