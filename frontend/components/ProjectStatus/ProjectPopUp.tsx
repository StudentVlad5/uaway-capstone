"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { BASE_URL } from "@/helper/CONST";

export default function ProjectPopUp() {
  const t = useTranslations("content");
  const [stats, setStats] = useState({ usersCount: 0, specialistsCount: 0 });
  const [hasUserClicked, setHasUserClicked] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("uaway_user_interested") === "true";
    }
    return false;
  });
  const [hasSpecialistClicked, setSpecialistHasClicked] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("uaway__specialist_interested") === "true";
    }
    return false;
  });

  useEffect(() => {
    fetch(`${BASE_URL}/stats`)
      .then((res) => res.json())
      .then(setStats);
  }, []);

  const handleUserInterest = async () => {
    if (hasUserClicked) return;
    const res = await fetch(`${BASE_URL}/stats/user-interest`, {
      method: "POST",
    });
    if (res.ok) {
      const data = await res.json();
      setStats(data);
      setHasUserClicked(true);
      localStorage.setItem("uaway_user_interested", "true");
    }
  };
  const handleSpecialistInterest = async () => {
    if (hasSpecialistClicked) return;
    const res = await fetch(`${BASE_URL}/stats/specialists-interest`, {
      method: "POST",
    });
    if (res.ok) {
      const data = await res.json();
      setStats(data);
      setSpecialistHasClicked(true);
      localStorage.setItem("uaway__specialist_interested", "true");
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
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
            disabled={hasUserClicked}
            className={`px-4 py-2 rounded-full text-sm font-medium transition ${
              hasUserClicked
                ? "bg-neutral-200 text-neutral-500 cursor-not-allowed"
                : "bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
            }`}
          >
            {hasUserClicked ? t("thank") : t("userBtn")}
          </button>

          <Link
            onClick={handleSpecialistInterest}
            href="/register"
            className={`px-4 py-2  rounded-full text-sm font-medium  ${
              hasSpecialistClicked
                ? "bg-neutral-200 text-neutral-500 cursor-not-allowed"
                : "bg-green-600 text-white hover:bg-green-700"
            } transition`}
          >
            {hasSpecialistClicked ? t("thank") : t("specBtn")} 🎁
          </Link>
        </div>
      </div>
    </motion.section>
  );
}
