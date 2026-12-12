"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ChevronRight, Home } from "lucide-react";

export default function Breadcrumbs({
  customLabels,
}: {
  customLabels?: Record<string, string>;
}) {
  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations("navigation");

  // Розбиваємо шлях на сегменти
  const segments = pathname
    .split("/")
    .filter((segment) => segment !== "" && segment !== locale);

  return (
    <nav className="flex items-center space-x-2 text-sm text-gray-500 mb-6">
      <Link
        href={`/${locale}`}
        className="hover:text-nl-blue transition-colors"
      >
        <Home size={16} />
      </Link>

      {segments.map((segment, index) => {
        const path = `/${locale}/${segments.slice(0, index + 1).join("/")}`;
        const isLast = index === segments.length - 1;

        // Використовуємо кастомну мітку (наприклад, ім'я майстра) або переклад для ключа
        const label = customLabels?.[segment] || t(segment) || segment;

        return (
          <div key={path} className="flex items-center space-x-2">
            <ChevronRight size={14} className="text-gray-300" />
            {isLast ? (
              <span className="font-bold text-slate-900 truncate max-w-[200px]">
                {label}
              </span>
            ) : (
              <Link href={path} className="hover:text-nl-blue capitalize">
                {label}
              </Link>
            )}
          </div>
        );
      })}
    </nav>
  );
}
