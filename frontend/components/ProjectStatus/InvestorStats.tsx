"use client";

import { motion } from "framer-motion";
import { useTranslations, useLocale } from "next-intl";
import {
  TrendingUp,
  Users,
  Euro,
  Briefcase,
  ArrowUpRight,
  BarChart3,
} from "lucide-react";

export default function InvestorStats() {
  const t = useTranslations("content");
  const locale = useLocale();

  const subject = encodeURIComponent(`Investor Inquiry — UAWay.EU (${locale})`);
  const body = encodeURIComponent(
    "Hello, I would like to discuss partnership and investment opportunities.",
  );

  const stats = [
    {
      index: "01",
      icon: Users,
      accent: "text-blue-600 bg-blue-50 border-blue-100",
      text: t("migrants_eu"),
    },
    {
      index: "02",
      icon: TrendingUp,
      accent: "text-emerald-600 bg-emerald-50 border-emerald-100",
      text: t("market_growth"),
    },
    {
      index: "03",
      icon: Euro,
      accent: "text-amber-600 bg-amber-50 border-amber-100",
      text: t("potential_revenue"),
    },
    {
      index: "04",
      icon: Briefcase,
      accent: "text-indigo-600 bg-indigo-50 border-indigo-100",
      text: t("market_reach"),
    },
  ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className="py-12 md:py-16 bg-slate-50/70"
    >
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] p-6 sm:p-10">
          {/* Header */}
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-7 max-w-3xl">
            <div className="inline-flex w-fit items-center gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <BarChart3 size={12} />
              <span>UAWay.EU</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              {t("title")}
            </h2>

            <p className="text-sm sm:text-base leading-relaxed text-slate-600">
              {t("text")}
            </p>
          </div>

          {/* KPI Grid (Ledger / Finance cards on light surface) */}
          <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-4">
            {stats.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.index}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 transition-all duration-200 hover:bg-white hover:border-blue-200 hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${item.accent}`}
                    >
                      <Icon size={18} />
                    </span>
                    <span className="font-mono text-xs font-semibold tracking-wider text-slate-400 tabular-nums">
                      KPI {item.index}
                    </span>
                  </div>

                  <p className="text-sm sm:text-[15px] font-semibold leading-snug text-slate-800">
                    {item.text}
                  </p>
                </div>
              );
            })}
          </div>

          {/* CTA Bar */}
          <div className="mt-7 flex flex-col gap-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <p className="max-w-2xl text-sm sm:text-base font-bold text-slate-900">
              {t("investor_cta")}
            </p>

            <a
              href={`mailto:vlad_np@ukr.net?subject=${subject}&body=${body}`}
              className="group inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white transition-all duration-200 hover:bg-blue-700 active:scale-[0.98] shadow-sm shadow-blue-600/20 hover:shadow-md hover:shadow-blue-600/30"
            >
              <span>{t("Discuss partnership")}</span>
              <ArrowUpRight
                size={16}
                className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </a>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
