"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import axios from "axios";
import { Link } from "@/navigation";
import api from "@/helper/api/axios";

const USER_INTEREST_KEY = "uaway_user_interested";
const SPECIALIST_INTEREST_KEY = "uaway_specialist_interested";

export default function ProjectPopUp() {
  const t = useTranslations("content");
  const [stats, setStats] = useState({ usersCount: 0, specialistsCount: 0 });

  // Group all client-only states to avoid hydration mismatch
  const [clientData, setClientData] = useState({
    isMounted: false,
    hasUserClicked: false,
    hasSpecialistClicked: false,
  });

  useEffect(() => {
    const controller = new AbortController();

    // 1. Load stats from backend API
    api
      .get("/stats", { signal: controller.signal })
      .then(({ data }) => {
        if (data) setStats(data);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        console.error("Stats fetch error:", err);
      });

    // 2. Read localStorage and mark component as mounted after a short delay
    const timer = setTimeout(() => {
      const userStored = localStorage.getItem(USER_INTEREST_KEY) === "true";
      const specStored =
        localStorage.getItem(SPECIALIST_INTEREST_KEY) === "true";

      setClientData({
        isMounted: true,
        hasUserClicked: userStored,
        hasSpecialistClicked: specStored,
      });
    }, 1500);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  // Avoid rendering on SSR / before client mount
  if (!clientData.isMounted) return null;

  const handleUserInterest = async () => {
    if (clientData.hasUserClicked) return;
    try {
      const { data } = await api.post("/stats/user-interest");
      if (data) setStats(data);
      setClientData((prev) => ({ ...prev, hasUserClicked: true }));
      localStorage.setItem(USER_INTEREST_KEY, "true");
    } catch (err) {
      console.error("User interest error:", err);
    }
  };

  const handleSpecialistInterest = async () => {
    if (clientData.hasSpecialistClicked) return;
    try {
      const { data } = await api.post("/stats/specialists-interest");
      if (data) setStats(data);
      setClientData((prev) => ({ ...prev, hasSpecialistClicked: true }));
      localStorage.setItem(SPECIALIST_INTEREST_KEY, "true");
    } catch (err) {
      console.error("Specialist interest error:", err);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed bottom-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-t border-neutral-200 p-4 shadow-2xl"
    >
      <div className="mx-auto max-w-5xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="text-sm md:text-base">
          <p className="font-bold text-blue-600">
            📊 {t("statsUsers")} {stats.usersCount} | {t("statsSpecs")}{" "}
            {stats.specialistsCount}
          </p>
          <p className="hidden md:block text-xs text-neutral-500">{t("adv")}</p>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleUserInterest}
            disabled={clientData.hasUserClicked}
            className={`px-4 py-2 rounded-full text-sm font-medium transition ${
              clientData.hasUserClicked
                ? "bg-neutral-200 text-neutral-500 cursor-not-allowed"
                : "bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
            }`}
          >
            {clientData.hasUserClicked ? t("thank") : t("userBtn")}
          </button>

          <Link
            onClick={handleSpecialistInterest}
            href="/register"
            className={`px-4 py-2 rounded-full text-sm font-medium transition ${
              clientData.hasSpecialistClicked
                ? "bg-neutral-200 text-neutral-500 cursor-not-allowed"
                : "bg-green-600 text-white hover:bg-green-700"
            }`}
          >
            {clientData.hasSpecialistClicked ? t("thank") : t("specBtn")} 🎁
          </Link>
        </div>
      </div>
    </motion.section>
  );
}
