import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth.js';

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/Login.vue'),
  },
  {
    path: '/',
    component: () => import('../components/AppLayout.vue'),
    children: [
      { path: '', name: 'Dashboard', component: () => import('../views/Dashboard.vue') },
      { path: 'courses', name: 'CourseList', component: () => import('../views/CourseList.vue') },
      { path: 'courses/new', name: 'CourseNew', component: () => import('../views/CourseEditor.vue') },
      { path: 'courses/:name/edit', name: 'CourseEdit', component: () => import('../views/CourseEditor.vue') },
      { path: 'courses/:name/files', name: 'FileManager', component: () => import('../views/FileManager.vue') },
      { path: 'pages', name: 'PageList', component: () => import('../views/PageList.vue') },
      { path: 'pages/:name/edit', name: 'PageEditor', component: () => import('../views/PageEditor.vue') },
      { path: 'history', name: 'HistoryList', component: () => import('../views/HistoryList.vue') },
    ],
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach(async (to, from, next) => {
  const auth = useAuthStore();
  if (!auth.authenticated && auth.loading) {
    await auth.checkSession();
  }
  if (to.path !== '/login' && !auth.authenticated) {
    auth.saveRedirect();
    return next('/login');
  }
  if (to.path === '/login' && auth.authenticated) {
    return next('/');
  }
  next();
});

export default router;
