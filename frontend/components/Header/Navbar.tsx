"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { motion, AnimatePresence } from "framer-motion";
import { Link, usePathname } from "@/navigation";
import { navMenu } from "@/helper/CONST";
import LanguageSwitcher from "./LanguageSwitcher";
import { MenuIcon, XIcon } from "../UI/Icons/icons";

interface NavItemData {
  key: string;
  path: string;
}

interface NavItemProps {
  item: NavItemData;
  t: (key: string) => string;
  pathname: string;
  onClick?: () => void;
  mobile?: boolean;
}

function NavItem({ item, t, pathname, onClick, mobile = false }: NavItemProps) {
  const itemPath = item.path.startsWith("/") ? item.path : `/${item.path}`;
  const isActive =
    itemPath === "/" ? pathname === "/" : pathname.startsWith(itemPath);

  if (mobile) {
    return (
      <Link
        href={itemPath}
        onClick={onClick}
        className={`w-full max-w-xs text-center px-6 py-3.5 rounded-2xl text-base font-bold transition-all ${
          isActive
            ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
            : "bg-slate-100/80 text-slate-700 hover:bg-slate-200/70"
        }`}
      >
        {t(item.key)}
      </Link>
    );
  }

  return (
    <Link
      href={itemPath}
      onClick={onClick}
      className={`relative px-4 py-2 rounded-xl text-sm font-bold transition-colors whitespace-nowrap ${
        isActive ? "text-blue-700" : "text-slate-600 hover:text-slate-900"
      }`}
    >
      {isActive && (
        <motion.span
          layoutId="navActivePill"
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className="absolute inset-0 rounded-xl bg-blue-50 border border-blue-100/90 -z-10"
        />
      )}
      {t(item.key)}
    </Link>
  );
}

export default function Navbar({ locale }: { locale: string }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = isMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMenuOpen]);

  return (
    <header className="fixed top-0 inset-x-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80 shadow-[0_1px_12px_-4px_rgba(15,23,42,0.06)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Logo */}
        <Link
          href="/"
          className="text-2xl sm:text-[26px] font-black tracking-tight flex items-center shrink-0"
        >
          <span className="text-blue-600">UA</span>
          <span className="text-amber-400">Way</span>
          <span className="text-rose-600">.EU</span>
        </Link>

        {/* Desktop Menu */}
        <nav
          aria-label="Main navigation"
          className="hidden lg:flex items-center gap-1 p-1 rounded-2xl bg-slate-50/80 border border-slate-200/60"
        >
          {navMenu.map((item) => (
            <NavItem key={item.key} item={item} t={t} pathname={pathname} />
          ))}
        </nav>

        {/* Right Controls: Compact Language Switcher & Mobile Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <LanguageSwitcher locale={locale} />

          <button
            className="lg:hidden relative z-50 w-10 h-10 rounded-xl border border-slate-200/90 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            aria-label="Toggle menu"
            aria-expanded={isMenuOpen}
            type="button"
          >
            {isMenuOpen ? <XIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="lg:hidden fixed inset-0 top-16 bg-white/95 backdrop-blur-md z-40 flex flex-col items-center justify-center gap-3 p-6 border-t border-slate-100"
          >
            {navMenu.map((item) => (
              <NavItem
                key={item.key}
                item={item}
                t={t}
                pathname={pathname}
                mobile
                onClick={() => setIsMenuOpen(false)}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
