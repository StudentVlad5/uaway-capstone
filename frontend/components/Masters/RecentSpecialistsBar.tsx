"use client";

import { useSyncExternalStore } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { History, ArrowUpRight, X, Trash2 } from "lucide-react";
import { Link } from "@/navigation";
import {
  RECENT_MASTERS_KEY,
  RecentSpecialistSnapshot,
  getRecentSpecialists,
  removeRecentSpecialist,
  clearRecentSpecialists,
} from "@/lib/Utils/specialistMetrics";
import defaultImage from "@/public/images/no-photo-available-icon.jpg";

const EMPTY_LIST: RecentSpecialistSnapshot[] = [];
let cachedRaw: string | null = null;
let cachedParsed: RecentSpecialistSnapshot[] = EMPTY_LIST;

function subscribeToRecent(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("recent-masters-updated", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("recent-masters-updated", callback);
  };
}

function getClientSnapshot(): RecentSpecialistSnapshot[] {
  const raw = localStorage.getItem(RECENT_MASTERS_KEY);
  if (raw === cachedRaw) return cachedParsed;
  cachedRaw = raw;
  cachedParsed = getRecentSpecialists();
  return cachedParsed;
}

function getServerSnapshot(): RecentSpecialistSnapshot[] {
  return EMPTY_LIST;
}

export function RecentSpecialistsBar() {
  const locale = useLocale();
  const t = useTranslations("specialists");

  const recentMasters = useSyncExternalStore(
    subscribeToRecent,
    getClientSnapshot,
    getServerSnapshot,
  );

  if (recentMasters.length === 0) return null;

  return (
    <section className="mb-6 p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <History size={15} className="text-blue-600" />
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
            {t("recently_viewed")}
          </h2>
        </div>

        <button
          type="button"
          onClick={clearRecentSpecialists}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
        >
          <Trash2 size={12} />
          <span>{t("clear_recent")}</span>
        </button>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-1">
        {recentMasters.map((master) => {
          const name =
            master.name?.[locale] || master.name?.en || t("specialist_default");
          const specialty =
            master.specialty?.[locale] || master.specialty?.en || "";

          return (
            <div
              key={master._id}
              className="group relative flex items-center gap-3 p-2.5 pr-8 rounded-xl bg-white border border-slate-200/80 hover:border-blue-300 hover:shadow-sm transition-all shrink-0 min-w-[210px] max-w-[250px]"
            >
              <Link
                href={`/masters/${master._id}`}
                className="flex items-center gap-3 min-w-0 flex-1"
              >
                <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                  <Image
                    src={master.imageUrl || defaultImage}
                    alt={name}
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 group-hover:text-blue-600 truncate">
                    {name}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {specialty}
                  </p>
                </div>

                <ArrowUpRight
                  size={14}
                  className="text-slate-400 group-hover:text-blue-600 shrink-0"
                />
              </Link>

              <button
                type="button"
                onClick={() => removeRecentSpecialist(master._id)}
                aria-label={t("remove_recent")}
                className="absolute top-1.5 right-1.5 p-0.5 rounded-full text-slate-300 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
