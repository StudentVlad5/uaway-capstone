"use client";

import { motion } from "framer-motion";
import { useRouter } from "@/navigation";
import { useTranslations, useLocale } from "next-intl";
import { ArrowLeft, Home, Search } from "lucide-react";
import { Link } from "@/navigation";

export default function NotFound() {
  const t = useTranslations("metadata_not_found");
  const locale = useLocale();
  const router = useRouter();

  return (
    <div className="relative min-h-[90vh] w-full flex items-center justify-center overflow-hidden bg-white dark:bg-neutral-950">
      {/* Декоративні фонові елементи */}
      <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-primary/10 rounded-full blur-3xl animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl" />

      <div className="relative z-10 container px-4 mx-auto">
        <div className="max-w-2xl mx-auto text-center">
          {/* Анімована іконка або графіка */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="mb-8 flex justify-center"
          >
            <div className="relative">
              <Search className="w-24 h-24 text-neutral-200 dark:text-neutral-800" />
              <motion.div
                initial={{ x: -10, y: -10 }}
                animate={{ x: 10, y: 10 }}
                transition={{
                  repeat: Infinity,
                  duration: 3,
                  repeatType: "mirror",
                }}
                className="absolute inset-0 flex items-center justify-center"
              >
                <span className="text-6xl font-black text-primary">404</span>
              </motion.div>
            </div>
          </motion.div>

          {/* Текстовий блок */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
          >
            <h1 className="text-4xl md:text-5xl font-bold text-neutral-900 dark:text-white mb-6">
              {t("anything_not_found")}
            </h1>
            <p className="text-lg text-neutral-600 dark:text-neutral-400 mb-10 max-w-lg mx-auto leading-relaxed">
              {t("description")}
            </p>
          </motion.div>

          {/* Кнопки управління */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <button
              onClick={() => router.back()}
              className="group flex items-center gap-2 px-8 py-3 rounded-full bg-neutral-100 dark:bg-neutral-900 text-neutral-900 dark:text-white font-medium hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-all active:scale-95"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              {t("back_to_previous_page") || "Back"}
            </button>

            <Link
              href={`/${locale}/`}
              className="group flex items-center gap-2 px-8 py-3 rounded-full bg-primary text-white font-medium hover:shadow-lg hover:shadow-primary/30 transition-all active:scale-95"
            >
              <Home className="w-4 h-4" />
              {t("back_to_home")}
            </Link>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
