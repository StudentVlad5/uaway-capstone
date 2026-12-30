import StatusBadge from "@/components/UI/StatusBadge/StatusBadge";

interface RequestStatusBadgeProps {
  status: string;
  label: string;
}

export function RequestStatusBadge({ status, label }: RequestStatusBadgeProps) {
  return (
    <StatusBadge
      status={status}
      label={label}
      className="px-3.5 py-1.5 text-xs font-black uppercase"
    />
  );
}
