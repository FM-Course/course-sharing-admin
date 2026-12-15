<template>
  <div>
    <div class="page-header">
      <h2>页面管理</h2>
      <span class="page-hint">编辑除课程页面外的其他内容页面</span>
    </div>

    <n-data-table
      :columns="columns"
      :data="pages"
      :loading="loading"
      :pagination="false"
      style="margin-top: 16px"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, h } from 'vue';
import { useRouter } from 'vue-router';
import { NDataTable, NButton } from 'naive-ui';
import api from '../api/index.js';

const router = useRouter();
const pages = ref([]);
const loading = ref(true);

const columns = [
  { title: '页面名称', key: 'title' },
  { title: '标识', key: 'name', width: 120 },
  {
    title: '操作', key: 'actions', width: 100,
    render(row) {
      return h(NButton, { size: 'small', onClick: () => router.push(`/pages/${row.name}/edit`) }, { default: () => '编辑' });
    },
  },
];

onMounted(async () => {
  loading.value = true;
  try {
    const res = await api.get('/pages');
    pages.value = res.data.data;
  } catch (e) {
    console.error(e);
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.page-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
h2 { margin: 0; }
.page-hint { color: var(--n-text-color-2); font-size: 0.9em; }
</style>
