import axios from "axios";
import Cookies from "js-cookie";
import { BASE_URL } from "../CONST";

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
});

// Automatically attach token from cookies if not provided explicitly
api.interceptors.request.use((config) => {
  if (!config.headers.Authorization) {
    const token = Cookies.get("accessToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Global 401 handler to clear invalid session token
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      Cookies.remove("accessToken");
    }
    return Promise.reject(error);
  },
);

export default api;
