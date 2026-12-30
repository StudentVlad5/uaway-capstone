import { useState } from "react";
import Cookies from "js-cookie";
import axios from "axios";
import {
  respondFromCabinet,
  completeServiceRequest,
  submitServiceReview,
  updateSpecialistAvailability,
  updateServiceRequestStatus,
} from "@/helper/api/serviceRequestApi";

interface UseOfferResponseArgs {
  onSuccess: () => Promise<void>;
  onError: (msg: string) => void;
  fallbackError: string;
}

export function useOfferResponse({
  onSuccess,
  onError,
  fallbackError,
}: UseOfferResponseArgs) {
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const runAction = async (
    id: string,
    fn: (token: string) => Promise<void>,
  ) => {
    const token = Cookies.get("accessToken");
    if (!token) return;

    setActionLoadingId(id);
    try {
      await fn(token);
      await onSuccess();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        onError(err.response?.data?.message || fallbackError);
      } else {
        onError(fallbackError);
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  return {
    actionLoadingId,
    respond: (
      requestId: string,
      action: "accept" | "decline",
      setBusy = false,
    ) =>
      runAction(requestId, async (token) => {
        await respondFromCabinet(token, requestId, {
          action,
          reason: setBusy ? "busy_on_site" : "other",
          setBusy,
        });
      }),
    startWork: (requestId: string) =>
      runAction(requestId, async (token) => {
        await updateServiceRequestStatus(token, requestId, "in_progress");
      }),
    complete: (requestId: string) =>
      runAction(requestId, async (token) => {
        await completeServiceRequest(token, requestId);
      }),
    submitReview: (requestId: string, rating: number, comment: string) =>
      runAction(requestId, async (token) => {
        await submitServiceReview(token, requestId, { rating, comment });
      }),
    updateAvailability: (
      specialistId: string,
      status: "available" | "busy" | "vacation",
    ) =>
      runAction(specialistId, async (token) => {
        await updateSpecialistAvailability(token, { specialistId, status });
      }),
  };
}
