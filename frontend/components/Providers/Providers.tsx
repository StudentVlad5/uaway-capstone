"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { getPublicSpecialistsWithLimits } from "@/helper/api/getPublicData";
import { ISpecialist } from "@/helper/types/specialist";
import { onFetchError } from "@/lib/Messages/NotifyMessages";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { Link } from "@/navigation";
import defaultImage from "@/public/images/no-photo-available-icon.jpg";
import { Lang } from "@/helper/types/common";

export const ProvidersSection: React.FC = () => {
  const [providers, setProviders] = useState<ISpecialist[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const t = useTranslations("providers");
  const locale = useLocale() as Lang;

  useEffect(() => {
    const fetchProviders = async () => {
      try {
        setIsLoading(true);
        const data = await getPublicSpecialistsWithLimits(20);
        if (Array.isArray(data.data)) {
          setProviders(data.data);
        }
      } catch (e) {
        console.error(e);
        onFetchError(t("Failed to load wizards"));
      } finally {
        setIsLoading(false);
      }
    };
    fetchProviders();
  }, [t]);

  const duplicatedProviders =
    providers.length > 0 ? [...providers, ...providers] : [];

  return (
    <section
      id="providers"
      className="py-16 md:py-20 bg-white text-slate-900 overflow-hidden"
    >
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <Link href="/masters" className="group">
            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 group-hover:text-blue-600 transition-colors">
              {t("Our Masters and Entrepreneurs")}
            </h2>
          </Link>

          <Link
            href="/masters"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors"
          >
            <span>{t("viewAll")}</span>
            <ArrowUpRight size={16} />
          </Link>
        </div>

        <div className="relative w-full overflow-hidden">
          <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-white to-transparent z-10 pointer-events-none" />
          <div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-white to-transparent z-10 pointer-events-none" />

          {isLoading ? (
            <div className="text-center py-20 flex justify-center">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
            </div>
          ) : (
            providers.length > 0 && (
              <motion.div
                className="flex gap-5 py-3"
                initial={{ opacity: 0 }}
                animate={{
                  opacity: 1,
                  x: ["0%", "-50%"],
                }}
                transition={{
                  opacity: { duration: 0.5 },
                  x: {
                    ease: "linear",
                    duration: 40,
                    repeat: Infinity,
                  },
                }}
                style={{ width: "max-content" }}
              >
                {duplicatedProviders.map((provider, index) => (
                  <Link
                    key={`${provider._id}-${index}`}
                    href={`/masters/${provider._id}`}
                    className="flex flex-col items-center w-52 shrink-0 group rounded-3xl border border-slate-200/90 bg-white p-5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_14px_28px_-12px_rgba(37,99,235,0.14)] hover:border-blue-200 transition-all duration-300"
                  >
                    <div className="w-24 h-24 relative mb-3.5 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80">
                      <Image
                        src={provider?.imageUrl || defaultImage}
                        alt={provider.name[locale] || "Master"}
                        fill
                        sizes="96px"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900 text-center line-clamp-1 group-hover:text-blue-600 transition-colors">
                      {provider.name[locale] || provider.name.uk}
                    </h3>
                    <span className="mt-2 inline-block px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-bold text-center line-clamp-1 max-w-full">
                      {provider?.specialty[locale]}
                    </span>
                  </Link>
                ))}
              </motion.div>
            )
          )}
        </div>
      </div>

      <div className="text-center mt-10">
        <Link
          href="/masters"
          className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white font-bold text-sm py-3.5 px-8 rounded-xl hover:bg-blue-700 shadow-sm shadow-blue-600/20 hover:shadow-md hover:shadow-blue-600/30 transition-all duration-200 active:scale-[0.98]"
        >
          <span>{t("viewAll")}</span>
          <ArrowUpRight size={16} />
        </Link>
      </div>
    </section>
  );
};
