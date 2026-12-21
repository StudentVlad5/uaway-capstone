import { useTranslations } from "next-intl";
import { Link } from "@/navigation";
import { ArrowUpRight } from "lucide-react";

export const CallToAction: React.FC = () => {
  const t = useTranslations("callToAction");
  return (
    <section id="cta" className="py-16 md:py-20 bg-white">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="rounded-3xl bg-gradient-to-br from-blue-600 to-blue-700 text-white p-8 sm:p-12 md:p-16 text-center shadow-[0_20px_40px_-20px_rgba(37,99,235,0.45)]">
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-4">
            {t("Join")}
          </h2>
          <p className="text-sm sm:text-base text-blue-100 mb-8 max-w-2xl mx-auto leading-relaxed">
            {t("Offer")}
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link
              href="/profile/add_business"
              className="inline-flex items-center justify-center gap-2 bg-white text-blue-700 font-bold text-sm py-3.5 px-8 rounded-xl hover:bg-blue-50 transition-all duration-200 shadow-sm active:scale-[0.98]"
            >
              <span>{t("Add your business")}</span>
              <ArrowUpRight size={16} />
            </Link>
            <Link
              href="/events"
              className="inline-flex items-center justify-center gap-2 bg-blue-500/30 text-white font-bold text-sm py-3.5 px-8 rounded-xl border border-white/30 hover:bg-blue-500/50 transition-all duration-200 active:scale-[0.98]"
            >
              <span>{t("Find an event")}</span>
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
