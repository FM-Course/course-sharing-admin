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
        <n-button text :loading="updating" @click="handleUpdate">更新站点</n-button>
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
import { h, computed, ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { NLayout, NLayoutSider, NLayoutHeader, NLayoutContent, NMenu, NButton, NTooltip, useMessage } from 'naive-ui';
import { useAuthStore } from '../stores/auth.js';
import api from '../api/index.js';
import { SpeedometerOutline, BookOutline, DocumentTextOutline } from '@vicons/ionicons5';

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();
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
];

const activeMenu = computed(() => {
  if (route.path.startsWith('/courses')) return 'courses';
  if (route.path.startsWith('/pages')) return 'pages';
  return 'dashboard';
});

function handleMenu(key) {
  if (key === 'dashboard') router.push('/');
  if (key === 'courses') router.push('/courses');
  if (key === 'pages') router.push('/pages');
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
.main-content { padding: 20px; }
</style>
