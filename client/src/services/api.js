import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({ baseURL, withCredentials: true });

api.interceptors.response.use(
  (res) => res,
  (err) => {
    // A guest's initial session check must not log out a subsequent sign-in.
    if (err.response?.status === 401 && err.config?.url !== '/auth/me') {
      const path = window.location.pathname;
      if (!path.startsWith('/login') && !path.startsWith('/register')) {
        window.dispatchEvent(new CustomEvent('auth:unauthorized'));
      }
    }
    return Promise.reject(err);
  }
);

export const extractMessage = (err, fallback = 'Terjadi kesalahan') =>
  (err && err.response && err.response.data && err.response.data.message) || (err && err.message) || fallback;

export default api;
