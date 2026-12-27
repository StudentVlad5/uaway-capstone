// frontend/helper/types/api.ts
export interface ApiErrorPayload {
  message?: string;
  error?: string;
}

export interface ApiListResponse<T> {
  data?: T[];
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}
