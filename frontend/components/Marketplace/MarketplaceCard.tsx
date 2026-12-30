"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowUpRight, MapPin } from "lucide-react";
import { Link } from "@/navigation";
import { MarketplaceCardProps } from "@/helper/types/market";
import defaultImage from "@/public/images/no-photo-available-icon.jpg";

export const MarketplaceCard: React.FC<MarketplaceCardProps> = ({
  id,
  type,
  title,
  subtitle,
  imageUrl,
  price,
  location,
}) => {
  const link = type === "product" ? `/products/${id}` : `/masters/${id}`;
  const t = useTranslations("market");
  const isService = type === "service";

  // Prevent empty string / null / undefined from breaking Next.js <Image>
  const validImageSrc =
    typeof imageUrl === "string" && imageUrl.trim().length > 0
      ? imageUrl
      : defaultImage;

  return (
    <article className="group flex flex-col h-full bg-white rounded-3xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_14px_28px_-12px_rgba(37,99,235,0.14)] hover:border-blue-200 transition-all duration-300 overflow-hidden">
      {/* Media Section */}
      <Link
        href={link}
        aria-label={title}
        className={`relative w-full shrink-0 overflow-hidden bg-slate-100 ${
          isService ? "aspect-square" : "aspect-[4/3]"
        }`}
      >
        <Image
          src={validImageSrc}
          alt={title || "Item"}
          fill
          sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 20vw"
          className={`transition-transform duration-500 ease-out group-hover:scale-105 ${
            isService ? "object-cover object-top" : "object-cover"
          }`}
        />

        {/* Subtle badge for services */}
        {isService && subtitle && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-blue-600/90 backdrop-blur-md text-white text-[10px] font-bold uppercase tracking-wider shadow-xs">
            {subtitle}
          </span>
        )}
      </Link>

      {/* Content Section */}
      <div className="p-4 flex flex-col flex-1">
        <Link href={link} className="group/title">
          <h3 className="text-sm font-extrabold text-slate-900 group-hover/title:text-blue-600 transition-colors line-clamp-2 leading-snug min-h-[2.5rem]">
            {title}
          </h3>
        </Link>

        {!isService && subtitle && (
          <p className="mt-1 text-xs font-medium text-slate-500 truncate">
            {subtitle}
          </p>
        )}

        {location && location !== "-" && (
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-500 truncate">
            <MapPin size={12} className="text-emerald-600 shrink-0" />
            <span className="truncate">{location}</span>
          </p>
        )}

        {/* Footer */}
        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="text-base font-black text-slate-900 tabular-nums">
            {Number(price) > 0 ? `€${price}` : "-"}
          </span>

          <Link
            href={link}
            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap"
          >
            <span>{t("more_details")}</span>
            <ArrowUpRight
              size={14}
              className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>
        </div>
      </div>
    </article>
  );
};
