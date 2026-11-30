import axios from 'axios';

// Dynamically use Render backend URL in production (Vercel) or fallback to local proxy in dev
const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
const baseURL = backendUrl ? `${backendUrl.replace(/\/+$/, '')}/api` : '/api';

const api = axios.create({
  baseURL
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
