import { useTranslations } from "next-intl";
import { Link } from "@/navigation";
import { ShieldCheck, ArrowUpRight } from "lucide-react";

export const LegalStatus: React.FC = () => {
  const t = useTranslations("legalStatus");
  return (
    <section id="status" className="py-16 md:py-20 bg-slate-50/70">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] p-8 md:p-12 text-center max-w-4xl mx-auto">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200/80 text-[11px] font-bold uppercase tracking-wider">
            <ShieldCheck size={13} />
            <span>{t("Importantly")}</span>
          </span>

          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 mt-4 mb-4">
            {t("navigation")}
          </h2>

          <p className="text-slate-600 text-sm sm:text-base mb-8 leading-relaxed max-w-2xl mx-auto">
            {t("lows")}
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link
              href="https://ind.nl/en/ukraine"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white font-bold text-sm py-3.5 px-6 rounded-xl hover:bg-blue-700 transition-all duration-200 shadow-sm shadow-blue-600/20 active:scale-[0.98]"
            >
              <span>{t("Official")}</span>
              <ArrowUpRight size={15} />
            </Link>
            <Link
              href="https://www.rijksoverheid.nl/onderwerpen/opvang-vluchtelingen-uit-oekraine"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-white border border-slate-200 text-slate-800 font-bold text-sm py-3.5 px-6 rounded-xl hover:border-blue-300 hover:text-blue-600 transition-all duration-200 active:scale-[0.98]"
            >
              <span>{t("National Government")} (NL)</span>
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
