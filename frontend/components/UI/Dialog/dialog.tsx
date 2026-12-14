import React from "react";
import { X } from "lucide-react";

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  closeOnOverlayClick?: boolean;
  children: React.ReactNode;
};

export function Dialog({
  open,
  onOpenChange,
  closeOnOverlayClick = true,
  children,
}: DialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4 z-50"
      onClick={() => {
        if (closeOnOverlayClick) {
          onOpenChange(false);
        }
      }}
    >
      {children}
    </div>
  );
}

type DivProps = React.HTMLAttributes<HTMLDivElement>;

export function DialogContent({
  className = "",
  children,
  ...props
}: DivProps) {
  return (
    <div
      className={`relative bg-white rounded-xl p-6 w-full shadow-xl ${className}`}
      onClick={(e) => e.stopPropagation()}
      {...props}
    >
      {children}
    </div>
  );
}

type DialogHeaderProps = DivProps & {
  onClose?: () => void;
  closeTitle?: string;
};

export function DialogHeader({
  className = "",
  children,
  onClose,
  closeTitle = "Close without saving",
  ...props
}: DialogHeaderProps) {
  return (
    <div
      className={`mb-4 flex items-center justify-between gap-4 border-b border-slate-100 pb-3 ${className}`}
      {...props}
    >
      <div>{children}</div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          title={closeTitle}
          aria-label={closeTitle}
          className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
        >
          <X size={20} />
        </button>
      )}
    </div>
  );
}

export function DialogTitle({ className = "", children, ...props }: DivProps) {
  return (
    <h2 className={`text-xl font-bold text-slate-900 ${className}`} {...props}>
      {children}
    </h2>
  );
}
