import axios from 'axios';

const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim();
export const API_BASE_URL = rawApiUrl
  ? rawApiUrl.startsWith('http')
    ? rawApiUrl.endsWith('/api')
      ? rawApiUrl
      : `${rawApiUrl.replace(/\/$/, '')}/api`
    : `https://${rawApiUrl}/api`
  : '/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('intentflow_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !window.location.pathname.includes('/login')) {
      localStorage.removeItem('intentflow_token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);
