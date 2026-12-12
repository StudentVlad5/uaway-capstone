"use client";

import { motion } from "framer-motion";
import { useTranslations, useLocale } from "next-intl";
import { TrendingUp, Users, Euro, Briefcase } from "lucide-react";

export default function InvestorStats() {
  const t = useTranslations("content");
  const locale = useLocale();

  const subject = encodeURIComponent(`Contact from UAWay.EU (${locale})`);
  const body = encodeURIComponent(
    "Hello, I would like to discuss partnership.",
  );

  const stats = [
    { icon: <Users className="text-blue-500" />, text: t("migrants_eu") },
    {
      icon: <TrendingUp className="text-green-500" />,
      text: t("market_growth"),
    },
    {
      icon: <Euro className="text-yellow-500" />,
      text: t("potential_revenue"),
    },
    {
      icon: <Briefcase className="text-purple-500" />,
      text: t("market_reach"),
    },
  ];

  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.95 }}
      whileInView={{ opacity: 1, scale: 1 }}
      className="container mx-auto my-12 rounded-3xl border-2 border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-50 p-8 shadow-lg"
    >
      <div className="mb-6 flex flex-col gap-2">
        <div className="flex justify-start items-center gap-4">
          <span className="flex  justify-center items-center h-3 w-3 animate-pulse rounded-full bg-blue-600"></span>
          <h2 className="text-xl font-semibold text-neutral-900">
            {t("title")}
          </h2>
        </div>
        <p className="mb-4 text-neutral-700">{t("text")}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {stats.map((item, index) => (
          <div
            key={index}
            className="flex items-center gap-4 bg-white/60 p-4 rounded-xl backdrop-blur-sm"
          >
            <div className="mt-1">{item.icon}</div>
            <p className="font-medium text-neutral-800 leading-tight">
              {item.text}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 border-t border-blue-200 pt-6">
        <p className="mb-4 text-neutral-700 itali font-bold">
          {t("investor_cta")}
        </p>
        <a
          href={`mailto:vlad_np@ukr.net?subject=${subject}&body=${body}`}
          className="inline-flex items-center justify-center rounded-xl bg-neutral-900 px-6 py-3 text-white transition hover:bg-neutral-800"
        >
          {t("Discuss partnership")}
        </a>
      </div>
    </motion.section>
  );
}
