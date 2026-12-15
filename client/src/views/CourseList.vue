<template>
  <div>
    <div class="page-header">
      <h2>课程列表</h2>
      <n-button type="primary" @click="router.push('/courses/new')">新增课程</n-button>
    </div>

    <n-data-table
      :columns="columns"
      :data="courses"
      :loading="loading"
      :pagination="{ pageSize: 20 }"
      style="margin-top: 16px"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, h } from 'vue';
import { useRouter } from 'vue-router';
import { NDataTable, NButton, NPopconfirm, useMessage } from 'naive-ui';
import api from '../api/index.js';

const router = useRouter();
const message = useMessage();
const courses = ref([]);
const loading = ref(true);

function compareRank(rowA, rowB) {
  const pa = String(rowA.rank || '0').split('.').map(Number);
  const pb = String(rowB.rank || '0').split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va !== vb) return va - vb;
  }
  return 0;
}

const columns = [
  { title: '课程名称', key: 'title', sorter: (a, b) => (a.title || '').localeCompare(b.title || '') },
  { title: '课程代码', key: 'code', sorter: (a, b) => (a.code || '').localeCompare(b.code || '') },
  { title: '分类', key: 'category', width: 100 },
  { title: 'Rank', key: 'rank', width: 100, sorter: compareRank },
  { title: '文件数', key: 'fileCount', width: 80, sorter: 'default' },
  {
    title: '操作', key: 'actions', width: 240,
    render(row) {
      return h('div', { style: { display: 'flex', gap: '8px' } }, [
        h(NButton, { size: 'small', onClick: () => router.push(`/courses/${row.name}/edit`) }, { default: () => '编辑' }),
        h(NButton, { size: 'small', onClick: () => router.push(`/courses/${row.name}/files`) }, { default: () => '文件管理' }),
        h(NPopconfirm, { onPositiveClick: () => handleDelete(row.name) }, {
          trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => '删除' }),
          default: () => `确定删除 ${row.title}？此操作不可恢复。`,
        }),
      ]);
    },
  },
];

async function fetchCourses() {
  loading.value = true;
  try {
    const res = await api.get('/courses');
    courses.value = res.data.data;
  } finally {
    loading.value = false;
  }
}

async function handleDelete(name) {
  try {
    await api.delete(`/courses/${encodeURIComponent(name)}`);
    message.success('课程已删除');
    fetchCourses();
  } catch (e) {
    message.error(e.response?.data?.error || '删除失败');
  }
}

onMounted(fetchCourses);
</script>

<style scoped>
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
h2 { margin: 0; }
</style>
