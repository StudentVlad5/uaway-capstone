import axios from "axios";

import { BASE_URL } from "../CONST";

export interface CreateServiceRequestPayload {
  dispatchMode?: "direct" | "auto_dispatch";
  targetSpecialistId?: string;
  category: string;
  title: string;
  description: string;
  urgency: "urgent_now" | "today" | "scheduled";
  estimatedBudget?: number;
  searchRadiusKm?: number;
  location: {
    city: string;
    address: string;
    lat: number;
    lng: number;
  };
  clientContact: {
    name: string;
    phone: string;
    preferredMessenger: string;
  };
}

// Public: fetch verified reviews for a specialist profile
export const getSpecialistReviews = async (specialistId: string) => {
  const response = await axios.get(
    `${BASE_URL}/service-requests/specialist/${specialistId}/reviews`,
  );
  return response.data;
};

// Client: create a new service request with idempotency protection
export const createServiceRequest = async (
  token: string,
  payload: CreateServiceRequestPayload,
  idempotencyKey: string,
) => {
  const response = await axios.post(`${BASE_URL}/service-requests`, payload, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Idempotency-Key": idempotencyKey,
    },
  });
  return response.data;
};

// Specialist (Magic Link from email): one-click accept or decline without login
export const quickRespondToOffer = async (payload: {
  token: string;
  action: "accept" | "decline";
  reason?: string;
  setBusy?: boolean;
}) => {
  const response = await axios.post(
    `${BASE_URL}/service-requests/quick-respond`,
    payload,
  );
  return response.data;
};

// Authenticated user/specialist: fetch my outgoing and incoming requests
export const getMyServiceRequests = async (token: string) => {
  const response = await axios.get(`${BASE_URL}/service-requests/my`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

// Specialist (Cabinet): accept or decline an active offer
export const respondFromCabinet = async (
  token: string,
  requestId: string,
  payload: {
    action: "accept" | "decline";
    reason?: string;
    comment?: string;
    setBusy?: boolean;
  },
) => {
  const response = await axios.patch(
    `${BASE_URL}/service-requests/${requestId}/respond`,
    payload,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  return response.data;
};

// Client or Specialist: mark request as completed
export const completeServiceRequest = async (
  token: string,
  requestId: string,
  agreedPrice?: number,
) => {
  const response = await axios.patch(
    `${BASE_URL}/service-requests/${requestId}/complete`,
    { agreedPrice },
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  return response.data;
};

// Client: submit rating & review after completion
export const submitServiceReview = async (
  token: string,
  requestId: string,
  payload: { rating: number; comment?: string },
) => {
  const response = await axios.post(
    `${BASE_URL}/service-requests/${requestId}/review`,
    payload,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  return response.data;
};

// Specialist: toggle availability status ("available" | "busy" | "vacation" | "offline")
export const updateSpecialistAvailability = async (
  token: string,
  payload: {
    specialistId?: string;
    status: "available" | "busy" | "vacation" | "offline";
    vacationUntil?: string | null;
  },
) => {
  const response = await axios.patch(
    `${BASE_URL}/service-requests/specialist/availability`,
    payload,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  return response.data;
};

// Client or Specialist: add/remove personal blacklist entry
export const toggleBlacklistEntry = async (
  token: string,
  payload: {
    targetType: "specialist" | "user";
    targetId: string;
    action: "block" | "unblock";
    reason?: string;
  },
) => {
  const response = await axios.post(
    `${BASE_URL}/service-requests/blacklist`,
    payload,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  return response.data;
};

export async function updateServiceRequestStatus(
  token: string,
  requestId: string,
  status: "in_progress" | "completed" | "cancelled",
) {
  const { data } = await axios.patch(
    `${BASE_URL}/service-requests/${requestId}/status`,
    { status },
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data;
}
