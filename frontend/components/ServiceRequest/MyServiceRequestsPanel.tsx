"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { UserCheck, Briefcase } from "lucide-react";
import { Button } from "@/components/UI/Button/Button";
import { useMyRequests } from "./hooks/useMyRequests";
import { useOfferResponse } from "./hooks/useOfferResponse";
import { ClientRequestCard } from "./ClientRequestCard";
import { SpecialistRequestCard } from "./SpecialistRequestCard";

export default function MyServiceRequestsPanel() {
  const locale = useLocale();
  const t = useTranslations("ServiceRequestsPanel");

  const [specFilter, setSpecFilter] = useState<
    "all" | "pending" | "accepted" | "declined"
  >("all");

  const {
    asClient,
    asSpecialist,
    specialistProfiles,
    loading,
    errorMsg,
    setErrorMsg,
    activeTab,
    setActiveTab,
    loadData,
  } = useMyRequests(t("errors.loadFailed"));

  const {
    actionLoadingId,
    respond,
    startWork,
    complete,
    submitReview,
    updateAvailability,
  } = useOfferResponse({
    onSuccess: loadData,
    onError: setErrorMsg,
    fallbackError: t("errors.actionFailed"),
  });

  const filteredSpecialistOrders = asSpecialist.filter((item) => {
    if (specFilter === "all") return true;
    if (specFilter === "pending") return item.myOutcome === "pending";
    if (specFilter === "accepted") {
      return item.myOutcome === "accepted" || item.myOutcome === "completed";
    }
    return item.myOutcome === "declined" || item.myOutcome === "expired";
  });

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="h-44 rounded-3xl bg-slate-100 animate-pulse border border-slate-200"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex gap-2">
          <Button
            type="button"
            variant={activeTab === "client" ? "primary" : "secondary"}
            onClick={() => setActiveTab("client")}
            className={`px-5 py-2.5 rounded-2xl font-bold ${
              activeTab === "client"
                ? "bg-ua-blue hover:bg-ua-blue/90 shadow-md"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200 shadow-none"
            }`}
          >
            <UserCheck size={18} />
            <span>
              {t("tabs.client")} ({asClient.length})
            </span>
          </Button>

          {specialistProfiles.length > 0 && (
            <Button
              type="button"
              variant={activeTab === "specialist" ? "danger" : "secondary"}
              onClick={() => setActiveTab("specialist")}
              className={`px-5 py-2.5 rounded-2xl font-bold ${
                activeTab === "specialist"
                  ? "bg-nl-red hover:bg-nl-red/90 shadow-md"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 shadow-none"
              }`}
            >
              <Briefcase size={18} />
              <span>
                {t("tabs.specialist")} ({asSpecialist.length})
              </span>
            </Button>
          )}
        </div>

        {activeTab === "specialist" && specialistProfiles[0] && (
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-2xl border border-slate-200">
            <span className="text-xs font-bold text-slate-500">
              {t("availability.label")}
            </span>
            {(["available", "busy", "vacation"] as const).map((st) => {
              const current =
                specialistProfiles[0].availability?.status || "available";
              return (
                <Button
                  key={st}
                  type="button"
                  size="sm"
                  variant={current === st ? "primary" : "ghost"}
                  isLoading={
                    actionLoadingId === specialistProfiles[0]._id &&
                    current === st
                  }
                  onClick={() =>
                    updateAvailability(specialistProfiles[0]._id, st)
                  }
                  className={`font-bold ${
                    current === st
                      ? st === "available"
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "bg-amber-500 hover:bg-amber-600 text-white"
                      : "text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {t(`availability.${st}`)}
                </Button>
              );
            })}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {activeTab === "client" && (
        <div className="space-y-4">
          {asClient.length === 0 ? (
            <div className="bg-slate-50 rounded-3xl p-10 text-center text-slate-500 border border-slate-200">
              {t("empty.client")}
            </div>
          ) : (
            asClient.map((order) => (
              <ClientRequestCard
                key={order._id}
                order={order}
                locale={locale}
                isLoading={actionLoadingId === order._id}
                onComplete={complete}
                onSubmitReview={submitReview}
              />
            ))
          )}
        </div>
      )}

      {activeTab === "specialist" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              {
                id: "all",
                label: `${t("filters.all")} (${asSpecialist.length})`,
              },
              {
                id: "pending",
                label: `${t("filters.pending")} (${
                  asSpecialist.filter((i) => i.myOutcome === "pending").length
                })`,
              },
              {
                id: "accepted",
                label: `${t("filters.accepted")} (${
                  asSpecialist.filter((i) =>
                    ["accepted", "completed"].includes(i.myOutcome),
                  ).length
                })`,
              },
              {
                id: "declined",
                label: `${t("filters.declined")} (${
                  asSpecialist.filter((i) =>
                    ["declined", "expired"].includes(i.myOutcome),
                  ).length
                })`,
              },
            ].map((f) => (
              <Button
                key={f.id}
                type="button"
                size="sm"
                variant={specFilter === f.id ? "primary" : "secondary"}
                onClick={() =>
                  setSpecFilter(
                    f.id as "all" | "pending" | "accepted" | "declined",
                  )
                }
                className={`font-bold ${
                  specFilter === f.id
                    ? "bg-slate-900 hover:bg-slate-800 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 shadow-none"
                }`}
              >
                {f.label}
              </Button>
            ))}
          </div>

          {filteredSpecialistOrders.length === 0 ? (
            <div className="bg-slate-50 rounded-3xl p-10 text-center text-slate-500 border border-slate-200">
              {t("empty.specialist")}
            </div>
          ) : (
            filteredSpecialistOrders.map((job) => (
              <SpecialistRequestCard
                key={job._id}
                job={job}
                isLoading={actionLoadingId === job._id}
                onRespond={respond}
                onStartWork={startWork}
                onComplete={complete}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}
