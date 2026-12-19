import axios from "axios";

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || "http://localhost:4000"}/api`,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("shiftpilot_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.startsWith("/login")) {
      localStorage.removeItem("shiftpilot_token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

export function apiError(error) {
  return error.response?.data?.error?.message || error.message || "Request failed";
}

export default api;
