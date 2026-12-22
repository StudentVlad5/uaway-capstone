import { useTranslations } from "next-intl";
import { Link } from "@/navigation";
import { ArrowUpRight, Sparkles } from "lucide-react";

export const CallToAction: React.FC = () => {
  const t = useTranslations("callToAction");

  return (
    <section id="cta" className="py-16 md:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white p-8 sm:p-12 md:p-16 text-center border border-slate-800 shadow-[0_24px_48px_-20px_rgba(15,23,42,0.45)]">
          {/* Subtle grid texture */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
              backgroundSize: "24px 24px",
            }}
          />

          {/* Soft ambient glow accents */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-blue-600/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-sky-500/20 blur-3xl"
          />

          {/* Content */}
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 text-blue-200 border border-white/15 text-[11px] font-bold uppercase tracking-wider mb-5">
              <Sparkles size={13} />
              <span>UAWay.EU</span>
            </span>

            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-4 text-white">
              {t("Join")}
            </h2>

            <p className="text-sm sm:text-base text-slate-300 mb-8 max-w-2xl mx-auto leading-relaxed">
              {t("Offer")}
            </p>

            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <Link
                href="/profile/add_business"
                className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm py-3.5 px-8 rounded-xl transition-all duration-200 shadow-lg shadow-blue-600/30 active:scale-[0.98]"
              >
                <span>{t("Add your business")}</span>
                <ArrowUpRight size={16} />
              </Link>

              <Link
                href="/events"
                className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/15 text-white font-bold text-sm py-3.5 px-8 rounded-xl border border-white/15 backdrop-blur-sm transition-all duration-200 active:scale-[0.98]"
              >
                <span>{t("Find an event")}</span>
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
