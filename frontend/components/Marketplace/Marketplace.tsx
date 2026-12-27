import {
  getPublicProductssWithLimits,
  getPublicServicesWithLimits,
} from "@/helper/api/getPublicData";
import { onFetchError } from "@/lib/Messages/NotifyMessages";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "use-intl";
import { ArrowUpRight } from "lucide-react";
import { MarketplaceCard } from "./MarketplaceCard";
import { MarketplaceCardSkeleton } from "./MarketplaceCardSkeleton";
import { Link } from "@/navigation";
import { ProductApi, ServiceApi, IMarketItem } from "@/helper/types/market";
import { motion } from "framer-motion";
import { container, it } from "@/helper/CONST";

export const MarketplaceSection: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"products" | "services">(
    "products",
  );
  const [products, setProducts] = useState<IMarketItem[]>([]);
  const [services, setServices] = useState<IMarketItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const t = useTranslations("market");
  const locale = useLocale() as "uk" | "en" | "nl" | "de";

  useEffect(() => {
    const fetchGoods = async () => {
      try {
        setIsLoading(true);

        const [resProducts, resServices] = await Promise.all([
          getPublicProductssWithLimits({ limit: 10 }),
          getPublicServicesWithLimits(10),
        ]);

        if (Array.isArray(resProducts?.data)) {
          const mappedProducts: IMarketItem[] = resProducts.data.map((p) => ({
            id: p._id,
            type: "product",
            title: p.title[locale] ?? p.title.en,
            subtitle: t("products"),
            imageUrl: p.images[0],
            price: Number(p.price),
            location:
              typeof p.location === "string"
                ? p.location
                : p.location?.address || "—",
          }));
          setProducts(mappedProducts);
        }

        const servicesList = Array.isArray(resServices)
          ? resServices
          : resServices?.data;

        if (Array.isArray(servicesList)) {
          const mappedServices: IMarketItem[] = servicesList.map(
            (s: ServiceApi) => ({
              id: s.id,
              type: "service",
              title: s.specialty[locale] ?? s.specialty.en,
              subtitle: t("service"),
              imageUrl: s.image,
              price: s.price,
              location: s.location,
            }),
          );
          setServices(mappedServices);
        }
      } catch (e) {
        onFetchError(t("Failed to load goods"));
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    };

    fetchGoods();
  }, [locale, t]);

  const currentItems = activeTab === "products" ? products : services;

  return (
    <section id="market" className="py-16 md:py-20 bg-slate-50/70">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 mb-10">
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">
            {t("Market: Made by Ukrainians")}
          </h2>

          {/* Pill Tab Switcher (matching ActiveEvents day/week/month) */}
          <div className="inline-flex w-fit p-1 bg-slate-200/70 rounded-xl">
            {(["products", "services"] as const).map((tab) => (
              <button
                type="button"
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-5 py-2 text-sm font-bold rounded-lg transition-all cursor-pointer ${
                  activeTab === tab
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab === "products" ? t("products") : t("service")}
              </button>
            ))}
          </div>
        </div>

        <motion.div
          key={`${activeTab}-${isLoading}`}
          layout
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5"
        >
          {isLoading
            ? Array.from({ length: 10 }).map((_, i) => (
                <motion.div key={`skeleton-${i}`} variants={it}>
                  <MarketplaceCardSkeleton />
                </motion.div>
              ))
            : currentItems.map((item) => (
                <motion.div key={item.id} variants={it}>
                  <MarketplaceCard {...item} />
                </motion.div>
              ))}
        </motion.div>

        <div className="text-center mt-10">
          <Link
            href={activeTab === "products" ? "/products" : "/masters"}
            className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white font-bold text-sm py-3.5 px-8 rounded-xl hover:bg-blue-700 shadow-sm shadow-blue-600/20 hover:shadow-md hover:shadow-blue-600/30 transition-all duration-200 active:scale-[0.98]"
          >
            <span>
              {activeTab === "products" ? t("all_goods") : t("all_services")}
            </span>
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
};
