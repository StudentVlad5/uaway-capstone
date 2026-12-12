"use client";
import { Link } from "@/navigation";
import { useTranslations } from "next-intl";
import { FileQuestion, CalendarOff, ArrowLeft } from "lucide-react";

interface EmptyStateProps {
  type: "news" | "events" | "list";
  title?: string;
}

export default function EmptyStateClient({ type, title }: EmptyStateProps) {
  const t = useTranslations("metadata_not_found");

  const config = {
    news: {
      icon: <FileQuestion size={64} className="text-slate-300" />,
      text: title || t("news_not_found"),
      link: "/news",
      linkText: t("back_to_news"),
    },
    events: {
      icon: <CalendarOff size={64} className="text-slate-300" />,
      text: title || t("events_not_found"),
      link: "/events",
      linkText: t("back_to_events"),
    },
    list: {
      icon: <FileQuestion size={64} className="text-slate-300" />,
      text: title || t("Наразі тут нічого немає"),
      link: "/",
      linkText: "На головну",
    },
  };

  const current = config[type] || config.list;

  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center min-h-[60vh]">
      <div className="mb-6 p-6 bg-slate-50 rounded-full">{current.icon}</div>
      <h2 className="text-3xl font-black uppercase italic text-slate-900 mb-4">
        {current.text}
      </h2>
      <p className="text-slate-500 mb-10 max-w-md">{t("description")}</p>
      <Link href={current.link}>
        <div className="flex items-center gap-2 px-8 py-3 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg hover:scale-105">
          <ArrowLeft size={18} /> {current.linkText}
        </div>
      </Link>
    </div>
  );
}
