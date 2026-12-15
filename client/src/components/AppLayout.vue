<template>
  <n-layout has-sider class="app-layout">
    <n-layout-sider bordered width="200">
      <div class="sidebar-header">管理后台</div>
      <n-menu
        :value="activeMenu"
        :options="menuOptions"
        @update:value="handleMenu"
      />
    </n-layout-sider>
    <n-layout>
      <n-layout-header bordered class="top-bar">
        <span class="top-title">CourseSharing Admin</span>
        <span v-if="changes.hasPendingChanges" class="pending-hint" title="关闭或刷新页面时会提示保存并触发内容更新">
          有未更新到站点的更改
        </span>
        <n-button text :type="changes.hasPendingChanges ? 'warning' : 'default'" :loading="updating" @click="handleUpdate">更新站点</n-button>
        <n-tooltip>
          <template #trigger>
            <n-button text type="warning" :loading="forceUpdating" @click="handleForceUpdate">
              强制更新
            </n-button>
          </template>
          仅在前端页面与 Admin 面板显示不一致时使用此功能
        </n-tooltip>
        <n-button text @click="handleLogout">退出登录</n-button>
      </n-layout-header>
      <n-layout-content class="main-content">
        <router-view />
      </n-layout-content>
    </n-layout>
  </n-layout>
</template>

<script setup>
import { h, computed, ref, onMounted, onUnmounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { NLayout, NLayoutSider, NLayoutHeader, NLayoutContent, NMenu, NButton, NTooltip, useMessage } from 'naive-ui';
import { useAuthStore } from '../stores/auth.js';
import { useChangesStore } from '../stores/changes.js';
import api from '../api/index.js';
import { SpeedometerOutline, BookOutline, DocumentTextOutline, ListOutline } from '@vicons/ionicons5';

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();
const changes = useChangesStore();
const message = useMessage();
const updating = ref(false);
const forceUpdating = ref(false);

function renderIcon(Icon) {
  return () => h(Icon);
}

const menuOptions = [
  { label: '仪表盘', key: 'dashboard', icon: renderIcon(SpeedometerOutline) },
  { label: '课程列表', key: 'courses', icon: renderIcon(BookOutline) },
  { label: '页面管理', key: 'pages', icon: renderIcon(DocumentTextOutline) },
  { label: '内容变更记录', key: 'history', icon: renderIcon(ListOutline) },
];

const activeMenu = computed(() => {
  if (route.path.startsWith('/courses')) return 'courses';
  if (route.path.startsWith('/pages')) return 'pages';
  if (route.path.startsWith('/history')) return 'history';
  return 'dashboard';
});

function handleMenu(key) {
  if (key === 'dashboard') router.push('/');
  if (key === 'courses') router.push('/courses');
  if (key === 'pages') router.push('/pages');
  if (key === 'history') router.push('/history');
}

async function handleUpdate() {
  updating.value = true;
  try {
    const res = await api.post('/update');
    if (res.data.changed) {
      message.success(res.data.message || '站点更新完成');
    } else {
      message.info(res.data.message || '无变化');
    }
  } catch (e) {
    message.error(e.response?.data?.error || '更新失败');
  } finally {
    updating.value = false;
  }
}

async function handleForceUpdate() {
  forceUpdating.value = true;
  try {
    const res = await api.post('/update', { force: true });
    message.success(res.data.message || '站点强制更新完成');
  } catch (e) {
    message.error(e.response?.data?.error || '强制更新失败');
  } finally {
    forceUpdating.value = false;
  }
}

async function handleLogout() {
  try {
    await api.post('/auth/logout');
  } catch (e) {
    // 更新失败不阻止退出
  }
  auth.logout();
}

async function syncPendingState() {
  try {
    const res = await api.get('/update/check');
    if (res.data.changed) changes.markDirty();
    else changes.clearDirty();
  } catch {
    // 网络错误时保留本地待更新状态
  }
}

function sendUpdateOnUnload() {
  if (!changes.hasPendingChanges) return;
  const url = `${import.meta.env.BASE_URL}api/update`;
  const body = new Blob([JSON.stringify({})], { type: 'application/json' });
  if (navigator.sendBeacon) {
    navigator.sendBeacon(url, body);
  } else {
    fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      keepalive: true,
    }).catch(() => {});
  }
}

function handleBeforeUnload(event) {
  if (!changes.hasPendingChanges) return;
  event.preventDefault();
  event.returnValue = '';
  return '';
}

function handlePageHide() {
  sendUpdateOnUnload();
}

let pendingTimer = null;

onMounted(() => {
  syncPendingState();
  pendingTimer = setInterval(syncPendingState, 30000);
  window.addEventListener('beforeunload', handleBeforeUnload);
  window.addEventListener('pagehide', handlePageHide);
});

onUnmounted(() => {
  if (pendingTimer) clearInterval(pendingTimer);
  window.removeEventListener('beforeunload', handleBeforeUnload);
  window.removeEventListener('pagehide', handlePageHide);
});
</script>

<style scoped>
.app-layout { min-height: 100vh; }
.sidebar-header {
  padding: 16px;
  font-size: 16px;
  font-weight: 600;
  text-align: center;
  border-bottom: 1px solid var(--n-border-color);
}
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  height: 48px;
}
.top-title { font-weight: 500; }
.pending-hint { color: #f0a020; font-size: 13px; }
.main-content { padding: 20px; }
</style>
