import axios from 'axios';
import toast from 'react-hot-toast';
import { STORAGE_KEYS } from '../constants';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5050/api';

const apiClient = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let isHandlingUnauthorized = false;

apiClient.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error?.response?.status;
    const payload = error?.response?.data;

    if (status === 401 && !isHandlingUnauthorized) {
      isHandlingUnauthorized = true;
      localStorage.removeItem(STORAGE_KEYS.TOKEN);
      localStorage.removeItem(STORAGE_KEYS.USER);
      toast.error('Session expired. Please log in again.');
      setTimeout(() => {
        isHandlingUnauthorized = false;
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
      }, 300);
    } else if (status === 403) {
      toast.error('You are not allowed to perform this action.');
    } else if (status >= 500) {
      toast.error(payload?.message || 'Something went wrong on the server.');
    }
    return Promise.reject(error);
  }
);

export function unwrap(promise) {
  return promise.then((res) => {
    const data = res.data;
    if (data && typeof data === 'object' && 'success' in data) {
      if (!data.success) throw new Error(data.message || 'Request failed');
      return data.data;
    }
    return data;
  });
}

export function apiErrorMessage(error, fallback = 'Request failed') {
  return (
    error?.response?.data?.message ||
    (error?.response?.data?.errors && Object.values(error.response.data.errors).flat()[0]) ||
    error?.message ||
    fallback
  );
}

export default apiClient;
