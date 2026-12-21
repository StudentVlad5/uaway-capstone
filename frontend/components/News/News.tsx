import { getPublicNews } from "@/helper/api/viewProductData";
import { onFetchError } from "@/lib/Messages/NotifyMessages";
import { useTranslations } from "next-intl";
import { Link } from "@/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { NewsCardSkeleton } from "./NewsCardSkeleton";
import { motion } from "framer-motion";
import { container } from "@/helper/CONST";
import NewsCard from "./NewsCard";
import { INews } from "@/helper/types/news";

export const NewsSection: React.FC = () => {
  const [news, setNews] = useState<INews[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [getError, setGetError] = useState(false);

  const t = useTranslations("news");

  useEffect(() => {
    const fetchNews = async () => {
      try {
        setIsLoading(true);
        const data = await getPublicNews(1, 3);

        if (Array.isArray(data.news)) {
          setNews(data.news);
          setGetError(false);
        }
      } catch (e) {
        setGetError(true);
        onFetchError(t("Failed to load news"));
        console.log(e);
      } finally {
        setIsLoading(false);
      }
    };

    fetchNews();
  }, [t]);

  return (
    <section id="news" className="py-16 md:py-20 bg-white">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">
            {t("latest")}
          </h2>

          <Link
            href="/news"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors"
          >
            <span>{t("viewAll")}</span>
            <ArrowUpRight size={16} />
          </Link>
        </div>

        <motion.div
          layout
          key={isLoading ? "loading" : "loaded"}
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <NewsCardSkeleton key={`skeleton-${i}`} />
            ))
          ) : getError ? (
            <div className="col-span-full text-center py-16 bg-slate-50 rounded-3xl border border-dashed border-slate-200 text-rose-600 font-semibold">
              {t("Error loading data")}
            </div>
          ) : (
            news.map((article) => <NewsCard key={article._id} item={article} />)
          )}
        </motion.div>
      </div>
    </section>
  );
};
