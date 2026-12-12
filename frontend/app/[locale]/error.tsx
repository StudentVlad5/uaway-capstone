"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { AlertCircle, RefreshCcw, Home } from "lucide-react";
import { Link } from "@/navigation";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("errors");

  useEffect(() => {
    // Логування помилки в сервіс на кшталт Sentry
    console.error("Application error:", error);
  }, [error]);

  return (
    <div className="relative min-h-[90vh] w-full flex items-center justify-center overflow-hidden bg-white dark:bg-neutral-950">
      {/* Декоративні фонові елементи (червоні тони для помилки) */}
      <div className="absolute top-1/4 right-1/4 w-64 h-64 bg-red-500/10 rounded-full blur-3xl animate-pulse" />
      <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-orange-500/5 rounded-full blur-3xl" />

      <div className="relative z-10 container px-4 mx-auto text-center">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mb-8 flex justify-center"
        >
          <div className="p-6 bg-red-50 dark:bg-red-900/10 rounded-full">
            <AlertCircle className="w-16 h-16 text-red-500" />
          </div>
        </motion.div>

        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
        >
          <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-white mb-4">
            {t("something_went_wrong")}
          </h1>
          <p className="text-neutral-600 dark:text-neutral-400 max-w-md mx-auto mb-10">
            {t("error_description")}
          </p>
        </motion.div>

        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          {/* Кнопка спробувати знову */}
          <button
            type="button"
            onClick={() => reset()}
            className="group flex items-center gap-2 px-8 py-3 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-medium hover:bg-neutral-800 dark:hover:bg-neutral-100 transition-all active:scale-95 shadow-lg"
          >
            <RefreshCcw className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" />
            {t("try_again")}
          </button>

          {/* Кнопка на головну */}
          <Link
            href="/"
            className="group flex items-center gap-2 px-8 py-3 rounded-full bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white border border-neutral-200 dark:border-neutral-800 font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-all active:scale-95"
          >
            <Home className="w-4 h-4" />
            {t("go_home")}
          </Link>
        </motion.div>

        {/* Технічна інформація (опціонально для розробки) */}
        {process.env.NODE_ENV === "development" && (
          <div className="mt-12 p-4 bg-gray-100 dark:bg-neutral-900 rounded-lg text-left max-w-xl mx-auto overflow-auto">
            <p className="text-xs font-mono text-red-500">{error.message}</p>
          </div>
        )}
      </div>
    </div>
  );
}
