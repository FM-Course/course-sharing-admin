<template>
  <div>
    <div class="page-header">
      <h2>内容变更记录</h2>
      <n-space>
        <n-input
          v-model:value="courseFilter"
          clearable
          placeholder="按课程名筛选"
          style="width: 180px"
          @keyup.enter="loadHistory"
        />
        <n-select
          v-model:value="actionFilter"
          clearable
          placeholder="按操作类型筛选"
          :options="actionOptions"
          style="width: 180px"
          @update:value="loadHistory"
        />
        <n-button type="primary" :loading="loading" @click="loadHistory">刷新</n-button>
      </n-space>
    </div>

    <n-card style="margin-top: 16px">
      <n-data-table
        :columns="columns"
        :data="rows"
        :loading="loading"
        :pagination="{ pageSize: 20 }"
        :row-key="row => row.id"
      />
    </n-card>

    <n-modal v-model:show="showDetail" preset="card" title="变更详情" style="width: 720px">
      <pre class="detail-json">{{ detailText }}</pre>
    </n-modal>
  </div>
</template>

<script setup>
import { ref, h, onMounted } from 'vue';
import { NCard, NDataTable, NInput, NSelect, NButton, NSpace, NModal, NTag, useMessage } from 'naive-ui';
import api from '../api/index.js';

const message = useMessage();
const rows = ref([]);
const loading = ref(false);
const courseFilter = ref('');
const actionFilter = ref(null);
const showDetail = ref(false);
const detailText = ref('');

const ACTION_LABELS = {
  course_created: '创建课程',
  course_updated: '更新课程',
  course_deleted: '删除课程',
  course_readme_updated: '更新课程 README',
  folder_created: '创建文件夹',
  folder_deleted: '删除文件夹',
  folder_renamed: '重命名文件夹',
  file_uploaded: '上传文件',
  file_overwritten: '覆盖文件',
  file_deleted: '删除文件',
  file_renamed: '重命名文件',
  page_updated: '更新页面',
};

const ACTION_TYPES = {
  course_created: 'success',
  course_updated: 'info',
  course_deleted: 'error',
  course_readme_updated: 'info',
  folder_created: 'success',
  folder_deleted: 'error',
  folder_renamed: 'warning',
  file_uploaded: 'success',
  file_overwritten: 'warning',
  file_deleted: 'error',
  file_renamed: 'warning',
  page_updated: 'info',
};

const actionOptions = Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label }));

function formatTime(ts) {
  if (!ts) return '-';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? ts : d.toLocaleString('zh-CN', { hour12: false });
}

function formatSummary(row) {
  const { action, before, after, details } = row;
  if (action === 'course_created') {
    return after ? `${after.title || after.name} (${after.code || '-'})，文件数 ${after.fileCount ?? '-'}` : '-';
  }
  if (action === 'course_deleted') {
    return before ? `${before.title || before.name} (${before.code || '-'})，文件数 ${before.fileCount ?? '-'}` : '-';
  }
  if (action === 'course_updated') {
    if (!before || !after) return '-';
    const changed = Object.keys(after).filter(k => before[k] !== after[k]);
    return changed.length ? changed.map(k => `${k}: ${before[k] ?? '-'} → ${after[k] ?? '-'}`).join('；') : '无字段变化';
  }
  if (action === 'course_readme_updated') {
    return `长度 ${before?.length ?? '-'} → ${after?.length ?? '-'}`;
  }
  if (action === 'folder_created' || action === 'folder_deleted') {
    return row.path || '-';
  }
  if (action === 'file_uploaded' || action === 'file_overwritten') {
    return after ? `${after.path || row.path} (${after.size ?? 0} bytes)` : (row.path || '-');
  }
  if (action === 'file_deleted' || action === 'folder_deleted') {
    return before ? `${before.path || row.path}${before.fileCount !== undefined ? `（${before.fileCount} 个文件）` : ''}` : (row.path || '-');
  }
  if (action === 'file_renamed' || action === 'folder_renamed') {
    return `${details?.oldPath || before?.path || '-'} → ${details?.newPath || after?.path || '-'}`;
  }
  if (action === 'page_updated') {
    return `${row.path || '-'}：长度 ${before?.length ?? '-'} → ${after?.length ?? '-'}`;
  }
  return row.path || '-';
}

function openDetail(row) {
  detailText.value = JSON.stringify(row, null, 2);
  showDetail.value = true;
}

const columns = [
  {
    title: '时间',
    key: 'timestamp',
    width: 180,
    render: (row) => formatTime(row.timestamp),
  },
  {
    title: '操作',
    key: 'action',
    width: 150,
    render: (row) => h(
      NTag,
      { type: ACTION_TYPES[row.action] || 'default', size: 'small', bordered: false },
      { default: () => ACTION_LABELS[row.action] || row.action }
    ),
  },
  { title: '课程', key: 'course', width: 220, render: (row) => row.course || '-' },
  { title: '路径', key: 'path', width: 220, ellipsis: { tooltip: true }, render: (row) => row.path || '-' },
  {
    title: '变更摘要',
    key: 'summary',
    minWidth: 260,
    ellipsis: { tooltip: true },
    render: (row) => formatSummary(row),
  },
  {
    title: '操作',
    key: 'actions',
    width: 90,
    fixed: 'right',
    render: (row) => h(
      NButton,
      { size: 'small', text: true, type: 'primary', onClick: () => openDetail(row) },
      { default: () => '查看' }
    ),
  },
];

async function loadHistory() {
  loading.value = true;
  try {
    const params = { limit: 500 };
    if (courseFilter.value.trim()) params.course = courseFilter.value.trim();
    if (actionFilter.value) params.action = actionFilter.value;
    const res = await api.get('/history', { params });
    rows.value = res.data.data || [];
  } catch (e) {
    message.error(e.response?.data?.error || '加载变更记录失败');
  } finally {
    loading.value = false;
  }
}

onMounted(loadHistory);
</script>

<style scoped>
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.page-header h2 { margin: 0; }
.detail-json {
  max-height: 60vh;
  overflow: auto;
  margin: 0;
  padding: 12px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.04);
  font-size: 12px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
