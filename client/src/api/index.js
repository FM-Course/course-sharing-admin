import axios from 'axios';
import { useAuthStore } from '../stores/auth.js';

const api = axios.create({
  baseURL: import.meta.env.BASE_URL + 'api',
  withCredentials: true,
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      const auth = useAuthStore();
      auth.saveRedirect();
      auth.logout();
    }
    return Promise.reject(err);
  },
);

export default api;
