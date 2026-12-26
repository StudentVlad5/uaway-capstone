import api from "@/helper/api/axios";

export const getIncomingServiceRequests = async (params?: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}) => {
  const { data } = await api.get("/service-requests/incoming", { params });
  return data;
};

export const getAllServiceRequestsAdmin = async (params?: {
  status?: string;
  search?: string;
  specialistId?: string;
  page?: number;
  limit?: number;
}) => {
  const { data } = await api.get("/service-requests/admin/all", { params });
  return data;
};

export const updateServiceRequestStatus = async (
  id: string,
  payload: { status: string; reason?: string; agreedPrice?: number },
) => {
  const { data } = await api.patch(`/service-requests/${id}/status`, payload);
  return data;
};

export const cloneServiceRequestToSpecialist = async (
  id: string,
  payload: {
    targetSpecialistId: string;
    cancelOriginal?: boolean;
    reason?: string;
  },
) => {
  const { data } = await api.post(`/service-requests/${id}/clone`, payload);
  return data;
};

export const getOrganizerTicketOrders = async (params?: {
  status?: string;
  search?: string;
  eventId?: string;
  page?: number;
  limit?: number;
}) => {
  const { data } = await api.get("/orders/organizer", { params });
  return data;
};

export const getAllTicketOrdersAdmin = async (params?: {
  status?: string;
  search?: string;
  eventId?: string;
  page?: number;
  limit?: number;
}) => {
  const { data } = await api.get("/orders/admin/all", { params });
  return data;
};

export const updateTicketOrderStatus = async (
  id: string,
  status: "new" | "accept" | "reject",
) => {
  const { data } = await api.patch(`/orders/${id}/status`, { status });
  return data;
};

export const updateServiceRequestDetails = async (
  id: string,
  payload: {
    title?: string;
    description?: string;
    urgency?: string;
    scheduledDate?: string | null;
    estimatedBudget?: number;
    agreedPrice?: number;
    location?: {
      address?: string;
      city?: string;
      postalCode?: string;
    };
    clientContact?: {
      name?: string;
      phone?: string;
      preferredMessenger?: string;
    };
  },
) => {
  const { data } = await api.patch(`/service-requests/${id}`, payload);
  return data;
};

export const searchSpecialistsForClone = async (search: string) => {
  const { data } = await api.get("/service-requests/admin/specialists", {
    params: { search },
  });
  return data;
};

export const updateTicketOrderDetails = async (
  id: string,
  payload: {
    bookingSeats?: number;
    priceTotal?: number;
    activeEventID?: string;
    userName?: string;
    userEmail?: string;
  },
) => {
  const { data } = await api.patch(`/orders/${id}/details`, payload);
  return data;
};
