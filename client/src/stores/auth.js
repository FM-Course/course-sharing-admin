import { defineStore } from 'pinia';
import { ref } from 'vue';
import api from '../api/index.js';

export const useAuthStore = defineStore('auth', () => {
  const authenticated = ref(false);
  const loading = ref(true);

  async function checkSession() {
    try {
      const res = await api.get('/auth/session');
      authenticated.value = res.data.authenticated;
    } catch {
      authenticated.value = false;
    } finally {
      loading.value = false;
    }
  }

  async function login(password) {
    const res = await api.post('/auth/login', { password });
    authenticated.value = true;
    return res.data;
  }

  function basePath() {
    const base = import.meta.env.BASE_URL; // '/admin/'
    return base === '/' ? '' : base.slice(0, -1); // '/admin'
  }

  function saveRedirect() {
    const base = basePath();
    let currentPath = window.location.pathname;
    if (base && currentPath.startsWith(base)) {
      currentPath = currentPath.slice(base.length); // '/admin/courses' → '/courses'
    }
    if (currentPath !== '/login') {
      sessionStorage.setItem('redirect', currentPath);
    }
  }

  function getRedirect() {
    const path = sessionStorage.getItem('redirect') || '/';
    sessionStorage.removeItem('redirect');
    return path;
  }

  function logout() {
    authenticated.value = false;
    api.post('/auth/logout').catch(() => {});
    window.location.href = basePath() + '/login';
  }

  return { authenticated, loading, checkSession, login, logout, saveRedirect, getRedirect };
});
