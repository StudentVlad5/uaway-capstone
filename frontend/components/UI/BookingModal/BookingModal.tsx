"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  User,
  Mail,
  Phone,
  Ticket,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { creatPublicOrder } from "@/helper/api/getPublicData";
import { onSuccess } from "@/lib/Messages/NotifyMessages";

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessBooking: () => void;
  eventData: {
    eventId: string;
    activeEventId: string;
    price: number;
    title: string;
  };
}

const BookingModal = ({
  isOpen,
  onClose,
  eventData,
  onSuccessBooking,
}: BookingModalProps) => {
  const [formData, setFormData] = useState({
    userName: "",
    userEmail: "",
    userPhone: "",
    bookingSeats: 1,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const t = useTranslations("make_order");

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) onClose();
    };

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isSubmitting, onClose]);

  const totalPrice = formData.bookingSeats * eventData.price;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const orderData = {
      eventId: eventData.eventId,
      activeEventID: eventData.activeEventId,
      userName: formData.userName.trim(),
      userEmail: formData.userEmail.trim(),
      userPhone: formData.userPhone.trim(),
      bookingSeats: formData.bookingSeats,
      priceTotal: totalPrice,
    };

    try {
      const response = await creatPublicOrder(orderData);

      if (response?.ok || response) {
        onSuccess(t("success"));
        onSuccessBooking();
        onClose();
      }
    } catch (error) {
      console.error("Booking error:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => !isSubmitting && onClose()}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-modal-title"
            className="relative w-full max-w-md bg-white rounded-3xl border border-slate-200/90 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.3)] overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 sm:px-7 pt-6 sm:pt-7 pb-5 bg-gradient-to-b from-slate-50/90 to-white border-b border-slate-100">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                aria-label="Close modal"
                className="absolute top-5 right-5 w-9 h-9 rounded-xl bg-slate-100/90 hover:bg-slate-200/80 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <X size={18} />
              </button>

              <h2
                id="booking-modal-title"
                className="text-xl font-extrabold text-slate-900 tracking-tight pr-10"
              >
                {t("title")}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm font-semibold text-blue-600 line-clamp-2 pr-8">
                {eventData.title}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
              {/* Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="userName"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500"
                >
                  {t("name")}
                </label>
                <div className="relative">
                  <User
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    required
                    minLength={2}
                    id="userName"
                    type="text"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    value={formData.userName}
                    onChange={(e) =>
                      setFormData({ ...formData, userName: e.target.value })
                    }
                  />
                </div>
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500"
                >
                  {t("email")}
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    required
                    id="email"
                    type="email"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    value={formData.userEmail}
                    onChange={(e) =>
                      setFormData({ ...formData, userEmail: e.target.value })
                    }
                  />
                </div>
              </div>

              {/* Phone (optional) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="userPhone"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500"
                >
                  {t.has("phone") ? t("phone") : "Phone (optional)"}
                </label>
                <div className="relative">
                  <Phone
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    id="userPhone"
                    type="tel"
                    placeholder="+31 6 12345678"
                    pattern="^\+?[\d\s\-()]{7,20}$"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    value={formData.userPhone}
                    onChange={(e) =>
                      setFormData({ ...formData, userPhone: e.target.value })
                    }
                  />
                </div>
              </div>

              {/* Seats */}
              <div className="space-y-1.5">
                <label
                  htmlFor="bookingSeats"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500"
                >
                  {t("seats")}
                </label>
                <div className="relative">
                  <Ticket
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    required
                    min={1}
                    id="bookingSeats"
                    type="number"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-900 tabular-nums outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    value={formData.bookingSeats}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        bookingSeats: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                  />
                </div>
              </div>

              {/* Total & Submit */}
              <div className="pt-4 mt-2 border-t border-slate-100 space-y-5">
                <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {t("total")}
                  </span>
                  <span className="text-2xl font-black text-slate-900 tabular-nums tracking-tight">
                    €{totalPrice}
                  </span>
                </div>

                <button
                  disabled={isSubmitting}
                  type="submit"
                  className="w-full py-3.5 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-all shadow-md shadow-blue-600/20 hover:shadow-lg hover:shadow-blue-600/30 active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>{t("processing")}...</span>
                    </>
                  ) : (
                    <span>{t("confirm")}</span>
                  )}
                </button>

                <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-400">
                  <ShieldCheck size={14} className="text-emerald-600" />
                  <span>
                    {eventData.price > 0
                      ? `€${eventData.price} × ${formData.bookingSeats}`
                      : t("title")}
                  </span>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default BookingModal;
