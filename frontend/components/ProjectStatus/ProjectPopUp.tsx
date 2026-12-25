"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslations } from "next-intl";
import axios from "axios";
import { Link } from "@/navigation";
import api from "@/helper/api/axios";

const USER_INTEREST_KEY = "uaway_user_interested";
const SPECIALIST_INTEREST_KEY = "uaway_specialist_interested";
const DISMISSED_KEY = "uaway_popup_dismissed";

export default function ProjectPopUp() {
  const t = useTranslations("content");
  const [stats, setStats] = useState({ usersCount: 0, specialistsCount: 0 });
  const [submitting, setSubmitting] = useState<"user" | "spec" | null>(null);

  const [clientData, setClientData] = useState({
    isMounted: false,
    isDismissed: false,
    hasUserClicked: false,
    hasSpecialistClicked: false,
  });

  useEffect(() => {
    const controller = new AbortController();

    api
      .get("/stats", { signal: controller.signal })
      .then(({ data }) => {
        if (data) setStats(data);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        console.error("Stats fetch error:", err);
      });

    const timer = setTimeout(() => {
      const dismissed = sessionStorage.getItem(DISMISSED_KEY) === "true";
      const userStored = localStorage.getItem(USER_INTEREST_KEY) === "true";
      const specStored =
        localStorage.getItem(SPECIALIST_INTEREST_KEY) === "true";

      setClientData({
        isMounted: true,
        isDismissed: dismissed,
        hasUserClicked: userStored,
        hasSpecialistClicked: specStored,
      });
    }, 1200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const handleDismiss = () => {
    sessionStorage.setItem(DISMISSED_KEY, "true");
    setClientData((prev) => ({ ...prev, isDismissed: true }));
  };

  const handleUserInterest = async () => {
    if (clientData.hasUserClicked || submitting) return;
    setSubmitting("user");
    try {
      const { data } = await api.post("/stats/user-interest");
      if (data) setStats(data);
      setClientData((prev) => ({ ...prev, hasUserClicked: true }));
      localStorage.setItem(USER_INTEREST_KEY, "true");
    } catch (err) {
      console.error("User interest error:", err);
    } finally {
      setSubmitting(null);
    }
  };

  const handleSpecialistInterest = async () => {
    if (clientData.hasSpecialistClicked || submitting) return;
    setSubmitting("spec");
    try {
      const { data } = await api.post("/stats/specialists-interest");
      if (data) setStats(data);
      setClientData((prev) => ({ ...prev, hasSpecialistClicked: true }));
      localStorage.setItem(SPECIALIST_INTEREST_KEY, "true");
    } catch (err) {
      console.error("Specialist interest error:", err);
    } finally {
      setSubmitting(null);
    }
  };

  if (!clientData.isMounted) return null;

  return (
    <AnimatePresence>
      {!clientData.isDismissed && (
        <motion.aside
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.98 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="fixed bottom-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-50 w-auto sm:max-w-3xl"
        >
          <div className="relative flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 rounded-2xl border border-slate-200/80 bg-white/90 px-3.5 py-2.5 sm:px-4 sm:py-2 shadow-lg shadow-slate-900/10 backdrop-blur-md">
            {/* Compact stats */}
            <div className="flex items-center gap-3 pr-6 sm:pr-0 text-xs text-slate-600 whitespace-nowrap">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                {t("statsUsers")}{" "}
                <strong className="font-semibold text-slate-900">
                  {stats.usersCount}
                </strong>
              </span>
              <span className="h-3 w-px bg-slate-200" />
              <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                {t("statsSpecs")}{" "}
                <strong className="font-semibold text-slate-900">
                  {stats.specialistsCount}
                </strong>
              </span>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 sm:ml-auto">
              <button
                type="button"
                onClick={handleUserInterest}
                disabled={clientData.hasUserClicked || submitting === "user"}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-xl text-xs font-medium transition whitespace-nowrap ${
                  clientData.hasUserClicked
                    ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                    : "bg-slate-900 text-white hover:bg-slate-800 active:scale-[0.98] cursor-pointer"
                }`}
              >
                {clientData.hasUserClicked ? t("thank") : t("userBtn")}
              </button>

              <Link
                onClick={handleSpecialistInterest}
                href="/register"
                className={`flex-1 sm:flex-none text-center px-3 py-1.5 rounded-xl text-xs font-medium transition whitespace-nowrap ${
                  clientData.hasSpecialistClicked
                    ? "bg-slate-100 text-slate-400 pointer-events-none"
                    : "bg-blue-600 text-white hover:bg-blue-700 active:scale-[0.98]"
                }`}
              >
                {clientData.hasSpecialistClicked ? t("thank") : t("specBtn")}
              </Link>

              {/* Close button (desktop inline) */}
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Close"
                className="hidden sm:inline-flex items-center justify-center h-6 w-6 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Close button (mobile top-right) */}
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close"
              className="sm:hidden absolute top-2 right-2.5 inline-flex items-center justify-center h-6 w-6 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              ×
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
