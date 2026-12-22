import Image from "next/image";
import { Link } from "@/navigation";
import about_us from "@/helper/images/about_us.webp";
import { useTranslations } from "next-intl";

export const AboutUs: React.FC = () => {
  const t = useTranslations("about");

  return (
    <section id="about" className="py-16 md:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="text-center md:text-left">
            <span className="inline-flex items-center px-3 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-bold uppercase tracking-wider">
              {t("About Us")}
            </span>

            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 my-4">
              {t("Strength Born of Trials")}
            </h2>

            <p className="text-slate-600 text-base md:text-lg mb-4 leading-relaxed text-justify">
              {t("part_1")}
            </p>
            <p className="text-slate-600 text-base md:text-lg mb-4 leading-relaxed text-justify">
              {t("part_2")}
            </p>
            <p className="text-slate-600 text-base md:text-lg mb-6 leading-relaxed text-justify">
              {t("part_3")}
            </p>

            <Link
              href="mailto:vlad_np@ukr.net?subject=Contact%20from%20website%20UAWay.EU&body=Hello%2C%0A%0AI%20would%20like%20to%20contact%20you."
              className="inline-flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-xl shadow-sm shadow-blue-600/20 transition-all duration-300"
            >
              {t("Contact us")}
            </Link>
          </div>

          <div className="flex justify-center md:justify-end">
            <Image
              src={about_us}
              alt={t("alt")}
              loading="eager"
              className="rounded-3xl border border-slate-200/90 shadow-[0_14px_28px_-12px_rgba(15,23,42,0.12)] object-cover w-full max-w-md"
              onError={(e) =>
                (e.currentTarget.src =
                  "https://placehold.co/600x400/eeeeee/222222?text=Помилка+зображення")
              }
            />
          </div>
        </div>
      </div>
    </section>
  );
};
