export type AppLocale = "uk" | "en" | "nl" | "de" | "pl";

export type ClientOrderStatus =
  | "searching"
  | "accepted"
  | "in_progress"
  | "completed"
  | "no_masters"
  | "cancelled";

export type SpecialistOutcome =
  | "pending"
  | "accepted"
  | "completed"
  | "declined"
  | "expired";

export interface ClientOrderItem {
  _id: string;
  requestCode: string;
  title: string;
  description: string;
  category: string;
  status: ClientOrderStatus;
  urgency: string;
  estimatedBudget?: number;
  agreedPrice?: number;
  createdAt: string;
  acceptedAt?: string;
  completedAt?: string;
  dispatchStatus?: string;
  location: { address: string; city: string };
  assignedSpecialist?: {
    _id: string;
    name: Record<string, string>;
    specialistCode: string;
    phone?: string;
    email?: string;
    rating?: number;
  };
  currentOfferSpecialist?: {
    name: Record<string, string>;
    specialistCode: string;
  };
  dispatchHistory?: Array<{
    specialistCode: string;
    outcome: string;
    offeredAt: string;
    respondedAt?: string;
  }>;
  review?: {
    rating?: number;
    comment?: string;
  };
}

export interface SpecialistOrderItem {
  _id: string;
  requestCode: string;
  title: string;
  description: string;
  category: string;
  status: string;
  myOutcome: SpecialistOutcome;
  urgency: string;
  estimatedBudget?: number;
  createdAt: string;
  city?: string | null;
  location?: {
    address: string;
    city: string;
  };
  clientContact?: {
    name: string;
    phone: string;
    preferredMessenger?: string;
  };
  myAttemptMeta?: {
    offeredAt?: string;
    respondedAt?: string;
    expiresAt?: string;
    distanceKm?: number;
  };
}

export interface SpecialistProfileSummary {
  _id: string;
  specialistCode: string;
  name: Record<string, string>;
  availability?: { status: "available" | "busy" | "vacation" | "offline" };
}
