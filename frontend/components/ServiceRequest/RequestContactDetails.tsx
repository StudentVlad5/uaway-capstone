import { Phone, Mail } from "lucide-react";

interface RequestContactDetailsProps {
  title: string;
  phone?: string;
  email?: string;
  preferredMessenger?: string;
  children?: React.ReactNode;
}

export function RequestContactDetails({
  title,
  phone,
  email,
  preferredMessenger,
  children,
}: RequestContactDetailsProps) {
  return (
    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-2">
      <p className="text-xs font-black uppercase text-emerald-800">{title}</p>
      <div className="flex flex-wrap items-center gap-4 text-sm font-bold text-emerald-950">
        {phone && (
          <a
            href={`tel:${phone}`}
            className="inline-flex items-center gap-1.5 underline"
          >
            <Phone size={15} />
            {phone}
          </a>
        )}
        {email && (
          <a
            href={`mailto:${email}`}
            className="inline-flex items-center gap-1.5 underline"
          >
            <Mail size={15} />
            {email}
          </a>
        )}
        {preferredMessenger && (
          <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white text-emerald-800 border border-emerald-200 uppercase">
            {preferredMessenger}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
