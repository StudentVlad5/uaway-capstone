export interface SpecialistRef {
  _id: string;
  specialistCode?: string;
  name?: Record<string, string>;
  email?: string;
  phone?: string;
}

export interface ServiceRequestItem {
  _id: string;
  requestCode: string;
  title: string;
  description: string;
  status: string;
  urgency: string;
  scheduledDate?: string | null;
  estimatedBudget?: number;
  agreedPrice?: number;
  createdAt: string;
  notificationStatus?: "pending" | "sent" | "failed";
  city?: string;
  location?: {
    city?: string;
    address?: string;
    postalCode?: string;
  };
  clientContact?: {
    name?: string;
    phone?: string;
    preferredMessenger?: string;
  };
  assignedSpecialist?: SpecialistRef | null;
  currentOfferSpecialist?: SpecialistRef | null;
}

export interface EditFormState {
  title: string;
  description: string;
  urgency: string;
  scheduledDate: string;
  estimatedBudget: string;
  agreedPrice: string;
  address: string;
  city: string;
  postalCode: string;
  clientName: string;
  clientPhone: string;
  preferredMessenger: string;
}

export const KNOWN_STATUSES = [
  "searching",
  "accepted",
  "in_progress",
  "completed",
  "cancelled",
  "no_masters",
  "disputed",
] as const;
