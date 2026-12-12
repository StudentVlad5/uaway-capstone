"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import defaultImage from "@/public/images/no-photo-available-icon.jpg";
import { Link } from "@/navigation";
import { ISpecialist } from "@/helper/types/specialist";
import { useLocale, useTranslations } from "next-intl";
import { Heart, Euro } from "lucide-react";
import Cookies from "js-cookie";
import { onFetchError } from "@/lib/Messages/NotifyMessages";
import { useFavorites } from "@/context/FavoritesContext";

interface MasterCardProps {
  master: ISpecialist;
}

export default function MasterCard({ master }: MasterCardProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const active = isFavorite(master._id);

  const locale = useLocale();
  const t = useTranslations("specialists");
  const token = Cookies.get("accessToken");

  const handleHeartClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!token) {
      onFetchError(t("Please log in"));
      return;
    }
    toggleFavorite(master._id);
  };

  return (
    <motion.article
      variants={{
        hidden: { opacity: 0, y: 30 },
        show: { opacity: 1, y: 0 },
      }}
      whileHover={{ y: -8 }}
      className="group relative bg-white rounded-3xl shadow-sm hover:shadow-2xl transition-all duration-500 overflow-hidden border border-gray-100"
    >
      <div className="relative h-64 w-full overflow-hidden">
        {/* Кнопка Обране */}
        <button
          type="button"
          title="favorite"
          onClick={handleHeartClick}
          className="absolute top-3 left-3 z-10 p-2 bg-white/90 rounded-full shadow-sm cursor-pointer"
        >
          <Heart
            size={18}
            className={`transition-colors ${active ? "fill-red-500 text-red-500" : "text-gray-400"}`}
          />
        </button>
        <Image
          src={master.imageUrl || defaultImage}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          alt={master.name[locale as keyof typeof master.name] || "Master"}
          fill
          priority
          className="object-cover transition-transform duration-700 group-hover:scale-110 cursor-pointer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

        <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm px-2 py-1 rounded-md shadow-sm flex items-center gap-1 border border-gray-100">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />{" "}
          {/* Індикатор "Online" або активності */}
          <span className="text-[11px] uppercase tracking-widest font-bold text-gray-400 mr-1">
            {t("Rating")}
          </span>
          <span className="text-sm font-bold text-blue-600">
            {master.rating || 0}
          </span>
        </div>

        <div className="absolute bottom-4 left-4 flex gap-2">
          {master.languages?.map((lang) => (
            <span
              key={lang}
              className="text-[10px] font-bold bg-blue-600/80 text-white px-2 py-1 rounded-md backdrop-blur-sm border border-white/20 uppercase"
            >
              {lang}
            </span>
          ))}
        </div>
      </div>

      <div className="p-5">
        <div className="mb-1">
          <span className="text-[10px] uppercase tracking-wider font-bold text-red-600">
            {master.specialty[locale as keyof typeof master.specialty]}
          </span>
          <h3 className="text-xl font-bold text-gray-900 group-hover:text-blue-600 transition-colors">
            {master.name[locale as keyof typeof master.name]}
          </h3>
        </div>

        <p className="mt-3 text-sm text-gray-600 line-clamp-2 leading-relaxed h-10">
          {master.description
            ? master.description[locale as keyof typeof master.description]
            : ""}
        </p>

        <div className="mt-auto pt-4 border-t border-gray-50 flex items-center justify-between gap-3">
          <div className="flex flex-col bg-blue-50/50 px-3 py-1.5 rounded-xl border border-blue-100/50 min-w-[90px]">
            <span className="text-[9px] text-blue-400 uppercase font-bold tracking-tight leading-none mb-1">
              {t("Price per hour")}
            </span>
            <div className="flex items-center gap-0.5">
              <span className="text-xl font-black text-blue-700 leading-none">
                {master.minOrder || 0}
              </span>
              <Euro size={14} className="text-blue-700 stroke-[3px]" />
            </div>
          </div>

          <Link
            href={`/masters/${master._id}`}
            className="flex-1 bg-red-500 hover:bg-red-600 text-white text-center py-2.5 rounded-xl text-sm font-bold transition-all active:scale-95 shadow-md shadow-red-500/20 cursor-pointer whitespace-nowrap"
          >
            {t("more details")}
          </Link>
        </div>
      </div>
    </motion.article>
  );
}
