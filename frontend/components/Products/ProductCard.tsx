import { ProductCardProps } from "@/helper/types/product";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { Link } from "@/navigation";
import { Sparkles, Recycle } from "lucide-react"; // Додаємо іконки
import { Lang } from "@/helper/types/common";

export const ProductCard = ({ product }: ProductCardProps) => {
  const locale = useLocale() as Lang;
  const t = useTranslations("products");

  // Безпечне отримання заголовка
  const title = product.title?.[locale] || product.title?.["en"] || "No title";

  const mainImage =
    product.images?.[0] || "https://placehold.co/400x400?text=No+Image";

  return (
    <div className="group bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 overflow-hidden flex flex-col h-full">
      {/* Зона зображення */}
      <div className="relative h-56 w-full overflow-hidden bg-gray-50">
        <Image
          src={mainImage}
          alt={title}
          fill
          className="object-contain p-2 transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
        />

        {/* Бейдж стану (Новий/Вживаний) */}
        <div className="absolute top-3 left-3">
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider shadow-sm backdrop-blur-md ${
              product.condition === "new"
                ? "bg-green-500/90 text-white"
                : "bg-orange-500/90 text-white"
            }`}
          >
            {product.condition === "new" ? (
              <>
                <Sparkles size={12} />
                {t("new")}
              </>
            ) : (
              <>
                <Recycle size={12} />
                {t("used")}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Контентна частина */}
      <div className="p-5 flex flex-col flex-grow">
        <div className="flex items-center gap-2 mb-2">
          {typeof product.location === "object" &&
            product.location?.address && (
              <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest bg-blue-50 px-2 py-0.5 rounded-md">
                {product.location.address}
              </span>
            )}
        </div>

        <h3 className="text-lg font-bold text-gray-800 line-clamp-2 min-h-[3.5rem] leading-tight group-hover:text-blue-600 transition-colors">
          {title}
        </h3>

        <div className="mt-auto pt-5 flex items-center justify-between gap-2 border-t border-gray-50">
          <div className="flex flex-col">
            <span className="text-xs text-gray-400 font-bold uppercase tracking-tighter leading-none mb-1">
              {t("price")}
            </span>
            <span className="text-2xl font-black text-gray-900 leading-none">
              €{product.price.toLocaleString()}
            </span>
          </div>

          <Link
            href={`/products/${product._id}`}
            className="flex items-center justify-center h-12 w-12 rounded-2xl bg-gray-900 text-white hover:bg-blue-600 transition-all duration-300 shadow-lg shadow-gray-200 hover:shadow-blue-200 group/btn"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="transition-transform group-hover/btn:translate-x-0.5"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </Link>
        </div>
      </div>
    </div>
  );
};
