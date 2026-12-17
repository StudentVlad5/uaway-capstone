"use client";

import { motion } from "framer-motion";
import MasterCard from "./MasterCard";
import { ISpecialist } from "@/helper/types/specialist";
import { useTranslations } from "next-intl";
import { FavoritesProvider } from "@/context/FavoritesContext";
import { SearchX } from "lucide-react";

interface MastersGridProps {
  filteredMasters: ISpecialist[];
}

export default function MastersGrid({ filteredMasters }: MastersGridProps) {
  const t = useTranslations("specialists");

  if (filteredMasters.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] px-6 py-14 text-center">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
          <SearchX size={24} />
        </div>
        <p className="text-sm sm:text-base font-bold text-slate-700">
          {t("No masters found for your request")}
        </p>
      </div>
    );
  }

  return (
    <FavoritesProvider>
      <motion.div
        initial="hidden"
        animate="show"
        variants={{
          hidden: { opacity: 0 },
          show: {
            opacity: 1,
            transition: { staggerChildren: 0.06 },
          },
        }}
        className="grid gap-6 items-stretch grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        {filteredMasters.map((master) => (
          <motion.div
            key={master._id?.toString()}
            className="h-full"
            variants={{
              hidden: { opacity: 0, y: 18 },
              show: { opacity: 1, y: 0 },
            }}
          >
            <MasterCard master={master} />
          </motion.div>
        ))}
      </motion.div>
    </FavoritesProvider>
  );
}
