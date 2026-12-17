"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Check } from "lucide-react";
import { usePathname, useRouter } from "@/navigation";

const LOCALES = [
  { code: "uk", label: "Українська" },
  { code: "nl", label: "Nederlands" },
  { code: "de", label: "Deutsch" },
  { code: "en", label: "English" },
  { code: "pl", label: "Polski" },
] as const;

type LocaleCode = (typeof LOCALES)[number]["code"];

interface LanguageSwitcherProps {
  locale: string;
}

export default function LanguageSwitcher({ locale }: LanguageSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentLocale = LOCALES.find((l) => l.code === locale) ?? LOCALES[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleChangeLanguage = (newLocale: LocaleCode) => {
    setIsOpen(false);
    if (newLocale === locale || isSwitching) return;

    setIsSwitching(true);
    router.replace(pathname, { locale: newLocale });
    setTimeout(() => setIsSwitching(false), 300);
  };

  return (
    <div ref={containerRef} className="relative z-50">
      {/* Compact Trigger Button */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label="Change language"
        className={`inline-flex items-center gap-2 h-10 px-2.5 rounded-xl border bg-white/90 text-slate-800 transition-all cursor-pointer shadow-xs ${
          isOpen
            ? "border-blue-300 ring-2 ring-blue-100"
            : "border-slate-200/90 hover:border-slate-300 hover:bg-slate-50"
        }`}
      >
        <span
          className="w-5 h-5 rounded-full bg-center bg-cover border border-slate-200/80 shrink-0"
          style={{
            backgroundImage: `url('/svg_images/${currentLocale.code}-flag.svg')`,
          }}
        />
        <span className="text-xs font-extrabold uppercase tracking-wider tabular-nums">
          {currentLocale.code}
        </span>
        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="text-slate-400 flex items-center"
        >
          <ChevronDown size={14} strokeWidth={2.5} />
        </motion.span>
      </motion.button>

      {/* Dropdown with staggered "domino" reveal */}
      <AnimatePresence>
        {isOpen && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            className="absolute right-0 mt-2 w-44 p-1.5 bg-white rounded-2xl border border-slate-200/90 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.16)] overflow-hidden"
          >
            {LOCALES.map((item, index) => {
              const isActive = item.code === locale;
              return (
                <motion.li
                  key={item.code}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.03, duration: 0.16 }}
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => handleChangeLanguage(item.code)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                      isActive
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-4 h-4 rounded-full bg-center bg-cover border border-slate-200/80 shrink-0"
                        style={{
                          backgroundImage: `url('/svg_images/${item.code}-flag.svg')`,
                        }}
                      />
                      <span className="text-xs font-bold truncate">
                        {item.label}
                      </span>
                    </span>

                    <span className="flex items-center gap-1 shrink-0">
                      {isActive ? (
                        <Check
                          size={14}
                          className="text-blue-600"
                          strokeWidth={3}
                        />
                      ) : (
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          {item.code}
                        </span>
                      )}
                    </span>
                  </button>
                </motion.li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
