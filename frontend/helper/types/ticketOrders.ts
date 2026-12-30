import type { Lang } from "@/helper/types/common";

export interface TicketOrderItem {
  _id: string;
  eventId?: {
    _id: string;
    title?: Partial<Record<Lang, string>>;
    category?: string;
  };
  activeEventID?: {
    _id: string;
    date?: string;
    price?: number;
  };
  userName: string;
  userEmail: string;
  userPhone?: string;
  bookingSeats: number;
  priceTotal: number;
  status: "new" | "accept" | "reject";
  createdAt: string;
}

export interface EventSlotOption {
  _id: string;
  date?: string;
  time?: string;
  price?: number;
  vacancies?: number;
  seats?: number;
  status?: string;
}

export interface EditTicketForm {
  userName: string;
  userEmail: string;
  userPhone: string;
  bookingSeats: string;
  activeEventID: string;
}

export const STATUS_BADGE: Record<TicketOrderItem["status"], string> = {
  new: "bg-amber-100 text-amber-800 border-amber-200",
  accept: "bg-emerald-100 text-emerald-800 border-emerald-200",
  reject: "bg-red-100 text-red-700 border-red-200",
};
