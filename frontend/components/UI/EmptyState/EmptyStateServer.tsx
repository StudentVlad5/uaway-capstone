// components/UI/EmptyState/EmptyStateDisplay.tsx
import { Link } from "@/navigation";
import { FileQuestion, CalendarOff, ArrowLeft } from "lucide-react";

interface EmptyStateProps {
  type: "news" | "events" | "list";
  title: string; // Передаємо вже перекладений текст
  description: string;
  linkText: string;
  link: string;
}

export default function EmptyStateDisplay({
  type,
  title,
  description,
  linkText,
  link,
}: EmptyStateProps) {
  const icons = {
    news: <FileQuestion size={64} className="text-slate-300" />,
    events: <CalendarOff size={64} className="text-slate-300" />,
    list: <FileQuestion size={64} className="text-slate-300" />,
  };

  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center min-h-[60vh]">
      <div className="mb-6 p-6 bg-slate-50 rounded-full">
        {icons[type] || icons.list}
      </div>
      <h2 className="text-3xl font-black uppercase italic text-slate-900 mb-4">
        {title}
      </h2>
      <p className="text-slate-500 mb-10 max-w-md">{description}</p>
      <Link href={link}>
        <div className="flex items-center gap-2 px-8 py-3 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg hover:scale-105">
          <ArrowLeft size={18} /> {linkText}
        </div>
      </Link>
    </div>
  );
}
