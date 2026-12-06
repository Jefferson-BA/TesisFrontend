import { useAuthStore } from '@/modules/auth/store/authStore';
import axios from 'axios';
import { loginURL } from '@/lib/redirects';

// El servidor Astro a?ade el JWT desde una cookie HttpOnly. El navegador nunca lo lee.
export const api = axios.create({ baseURL: '/api/backend', timeout: 35000 });
api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      typeof window !== 'undefined'
    ) {
      useAuthStore.getState().clearSession();
      if (
        window.location.pathname !== '/login' &&
        window.location.pathname !== '/register'
      ) {
        window.location.assign(
          loginURL(window.location.pathname + window.location.search),
        );
      }
    }
    return Promise.reject(error);
  },
);
