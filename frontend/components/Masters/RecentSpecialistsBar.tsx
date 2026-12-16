"use client";

import { useSyncExternalStore } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { History, ArrowUpRight } from "lucide-react";
import { Link } from "@/navigation";
import { ISpecialist } from "@/helper/types/specialist";
import { getRecentSpecialistIds } from "@/lib/Utils/specialistMetrics";
import defaultImage from "@/public/images/no-photo-available-icon.jpg";

interface RecentSpecialistsBarProps {
  specialists: ISpecialist[];
}

const EMPTY_IDS: string[] = [];
let cachedRawIds: string | null = null;
let cachedParsedIds: string[] = EMPTY_IDS;

function subscribeToStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getClientSnapshot(): string[] {
  const raw = localStorage.getItem("uaway_recent_masters");
  if (raw === cachedRawIds) {
    return cachedParsedIds;
  }
  cachedRawIds = raw;
  cachedParsedIds = getRecentSpecialistIds();
  return cachedParsedIds;
}

function getServerSnapshot(): string[] {
  return EMPTY_IDS;
}

export function RecentSpecialistsBar({
  specialists,
}: RecentSpecialistsBarProps) {
  const locale = useLocale();
  const t = useTranslations("specialists");

  const recentIds = useSyncExternalStore(
    subscribeToStorage,
    getClientSnapshot,
    getServerSnapshot,
  );

  const recentMasters = recentIds
    .map((id) => specialists.find((s) => s._id === id))
    .filter((item): item is ISpecialist => Boolean(item));

  if (recentMasters.length === 0) return null;

  return (
    <section className="mb-6 p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80">
      <div className="flex items-center gap-2 mb-3">
        <History size={15} className="text-blue-600" />
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
          {t.has("recently_viewed") ? t("recently_viewed") : "Recently viewed"}
        </h2>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-1">
        {recentMasters.map((master) => {
          const name =
            master.name?.[locale as keyof typeof master.name] ||
            master.name?.en ||
            "Specialist";
          const specialty =
            master.specialty?.[locale as keyof typeof master.specialty] ||
            master.specialty?.en ||
            "";

          return (
            <Link
              key={master._id}
              href={`/masters/${master._id}`}
              className="group flex items-center gap-3 p-2.5 pr-3.5 rounded-xl bg-white border border-slate-200/80 hover:border-blue-300 hover:shadow-sm transition-all shrink-0 min-w-[210px] max-w-[250px]"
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
          );
        })}
      </div>
    </section>
  );
}
