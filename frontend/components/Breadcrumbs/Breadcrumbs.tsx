"use client";

import { Link, usePathname } from "@/navigation";
import { useTranslations } from "next-intl";
import { ChevronRight, Home } from "lucide-react";

export default function Breadcrumbs({
  customLabels,
}: {
  customLabels?: Record<string, string>;
}) {
  const pathname = usePathname();
  const t = useTranslations("navigation");
  const segments = pathname.split("/").filter((segment) => segment !== "");

  return (
    <nav className="flex items-center space-x-2 text-sm text-gray-500 mb-6">
      <Link href="/" className="hover:text-nl-blue transition-colors">
        <Home size={16} />
      </Link>

      {segments.map((segment, index) => {
        const path = `/${segments.slice(0, index + 1).join("/")}`;
        const isLast = index === segments.length - 1;
        let label = segment;
        try {
          label = customLabels?.[segment] || t(segment);
        } catch {
          label = segment;
        }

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
