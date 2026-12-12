"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { Link } from "@/navigation";
import { BASE_URL } from "@/helper/CONST";

export default function ProjectPopUp() {
  const t = useTranslations("content");
  const [stats, setStats] = useState({ usersCount: 0, specialistsCount: 0 });

  // Об'єднуємо всі стани, що залежать від клієнта
  const [clientData, setClientData] = useState({
    isMounted: false,
    hasUserClicked: false,
    hasSpecialistClicked: false,
  });

  useEffect(() => {
    // 1. Спочатку завантажуємо статистику (зовнішній API)
    fetch(`${BASE_URL}/stats`)
      .then((res) => res.json())
      .then((data) => setStats(data))
      .catch((err) => console.error("Stats fetch error:", err));

    // 2. Читаємо localStorage і позначаємо монтаж одним викликом
    const timer = setTimeout(() => {
      const userStored =
        localStorage.getItem("uaway_user_interested") === "true";
      const specStored =
        localStorage.getItem("uaway__specialist_interested") === "true";

      setClientData({
        isMounted: true,
        hasUserClicked: userStored,
        hasSpecialistClicked: specStored,
      });
    }, 1500); // 1.5 секунди затримки

    return () => clearTimeout(timer); // Очищення таймера при розмонтуванні
  }, []);

  // Якщо ще не на клієнті — нічого не рендеримо (уникаємо помилки гідратації)
  if (!clientData.isMounted) return null;

  const handleUserInterest = async () => {
    if (clientData.hasUserClicked) return;
    const res = await fetch(`${BASE_URL}/stats/user-interest`, {
      method: "POST",
    });
    if (res.ok) {
      const data = await res.json();
      setStats(data);
      setClientData((prev) => ({ ...prev, hasUserClicked: true }));
      localStorage.setItem("uaway_user_interested", "true");
    }
  };

  const handleSpecialistInterest = async () => {
    if (clientData.hasSpecialistClicked) return;
    const res = await fetch(`${BASE_URL}/stats/specialists-interest`, {
      method: "POST",
    });
    if (res.ok) {
      const data = await res.json();
      setStats(data);
      setClientData((prev) => ({ ...prev, hasSpecialistClicked: true }));
      localStorage.setItem("uaway__specialist_interested", "true");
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
