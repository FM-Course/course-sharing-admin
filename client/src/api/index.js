import axios from 'axios';
import { useAuthStore } from '../stores/auth.js';
import { useChangesStore } from '../stores/changes.js';

const api = axios.create({
  baseURL: import.meta.env.BASE_URL + 'api',
  withCredentials: true,
});

api.interceptors.response.use(
  (res) => {
    const method = (res.config.method || 'get').toLowerCase();
    const url = res.config.url || '';
    const isMutation = ['post', 'put', 'delete', 'patch'].includes(method);
    if (isMutation && url.startsWith('/update')) {
      useChangesStore().clearDirty();
    } else if (isMutation && !url.startsWith('/auth/')) {
      useChangesStore().markDirty();
    }
    return res;
  },
  (err) => {
    const requestUrl = err.config?.url || '';
    const isLoginRequest = requestUrl.endsWith('/auth/login');
    if (err.response?.status === 401 && !isLoginRequest) {
      const auth = useAuthStore();
      auth.saveRedirect();
      auth.logout();
    }
    return Promise.reject(err);
  },
);

export default api;
