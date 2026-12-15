<template>
  <div>
    <div class="page-header">
      <h2>文件管理 — {{ courseName }}</h2>
      <n-button @click="router.push('/courses')">返回课程列表</n-button>
    </div>

    <n-card style="margin-top: 16px">
      <div class="file-manager">
        <div class="tree-panel">
          <n-space style="margin-bottom: 8px">
            <n-button size="small" @click="showUpload = true">上传</n-button>
            <n-button size="small" @click="showMkdir">新建文件夹</n-button>
            <n-button size="small" :disabled="!selectedItem" @click="showRename">重命名</n-button>
            <n-popconfirm
              :disabled="!selectedItem"
              @positive-click="handleDelete"
            >
              <template #trigger>
                <n-button size="small" type="error" :disabled="!selectedItem">删除</n-button>
              </template>
              确定删除 "{{ selectedItem?.name }}"？（文件夹内容将被递归删除）
            </n-popconfirm>
          </n-space>
          <n-spin :show="loading">
            <FileTree
              :nodes="fileTree"
              @select="handleTreeSelect"
            />
          </n-spin>
        </div>
      </div>
    </n-card>

    <FileUpload
      v-model:show="showUpload"
      :course-name="courseName"
      :current-path="currentPath"
      @uploaded="handleUploaded"
    />

    <!-- 新建文件夹对话框 -->
    <n-modal v-model:show="mkdirModal" preset="card" title="新建文件夹" style="width: 400px">
      <n-input v-model:value="newDirName" placeholder="文件夹名" />
      <template #footer>
        <n-space justify="end">
          <n-button @click="mkdirModal = false">取消</n-button>
          <n-button type="primary" @click="handleMkdir">创建</n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 重命名对话框 -->
    <n-modal v-model:show="renameModal" preset="card" title="重命名" style="width: 400px">
      <n-input v-model:value="newName" placeholder="新名称" />
      <template #footer>
        <n-space justify="end">
          <n-button @click="renameModal = false">取消</n-button>
          <n-button type="primary" @click="handleRename">确认</n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NCard, NButton, NSpin, NPopconfirm, NModal, NInput, NSpace, useMessage } from 'naive-ui';
import FileTree from '../components/FileTree.vue';
import FileUpload from '../components/FileUpload.vue';
import api from '../api/index.js';
import { useChangesStore } from '../stores/changes.js';

const route = useRoute();
const router = useRouter();
const message = useMessage();
const changes = useChangesStore();

const courseName = computed(() => route.params.name);
const fileTree = ref([]);
const loading = ref(true);
const selectedItem = ref(null);
const currentPath = ref('');

const showUpload = ref(false);
const mkdirModal = ref(false);
const newDirName = ref('');
const renameModal = ref(false);
const newName = ref('');

async function refreshTree() {
  loading.value = true;
  try {
    const res = await api.get(`/courses/${encodeURIComponent(courseName.value)}`);
    fileTree.value = res.data.data.fileTree || [];
  } catch (e) {
    message.error('加载文件树失败');
  } finally {
    loading.value = false;
  }
}

function handleUploaded() {
  changes.markDirty();
  refreshTree();
}

function handleTreeSelect(item) {
  selectedItem.value = item;
  const itemPath = item.key || item.path || item.name || '';
  const isFile = item.isLeaf === true || item.type === 'file';
  currentPath.value = isFile
    ? itemPath.split('/').slice(0, -1).join('/')
    : itemPath;
}

function showMkdir() {
  newDirName.value = '';
  mkdirModal.value = true;
}

async function handleMkdir() {
  if (!newDirName.value.trim()) return;
  try {
    await api.post(`/courses/${encodeURIComponent(courseName.value)}/files/mkdir`, {
      path: currentPath.value ? `${currentPath.value}/${newDirName.value}` : newDirName.value,
    });
    message.success('文件夹已创建');
    mkdirModal.value = false;
    refreshTree();
  } catch (e) {
    message.error(e.response?.data?.error || '创建失败');
  }
}

function showRename() {
  if (!selectedItem.value) return;
  newName.value = selectedItem.value.name || '';
  renameModal.value = true;
}

async function handleRename() {
  if (!selectedItem.value || !newName.value.trim()) return;
  const oldPath = selectedItem.value.key || selectedItem.value.path || selectedItem.value.name;
  const parent = oldPath.split('/').slice(0, -1).join('/');
  const newPath = parent ? `${parent}/${newName.value}` : newName.value;
  const wasDirectory = !(selectedItem.value.isLeaf === true || selectedItem.value.type === 'file');
  try {
    await api.put(`/courses/${encodeURIComponent(courseName.value)}/files/rename`, { oldPath, newPath });
    message.success('已重命名');
    if (wasDirectory && (currentPath.value === oldPath || currentPath.value.startsWith(`${oldPath}/`))) {
      currentPath.value = `${newPath}${currentPath.value.slice(oldPath.length)}`;
    }
    renameModal.value = false;
    selectedItem.value = null;
    refreshTree();
  } catch (e) {
    message.error(e.response?.data?.error || '重命名失败');
  }
}

async function handleDelete() {
  if (!selectedItem.value) return;
  const path = selectedItem.value.key || selectedItem.value.path || selectedItem.value.name;
  try {
    await api.delete(`/courses/${encodeURIComponent(courseName.value)}/files?path=${encodeURIComponent(path)}`);
    message.success('已删除');
    if (currentPath.value === path || currentPath.value.startsWith(`${path}/`)) {
      currentPath.value = '';
    }
    selectedItem.value = null;
    refreshTree();
  } catch (e) {
    message.error(e.response?.data?.error || '删除失败');
  }
}

onMounted(refreshTree);
</script>

<style scoped>
.page-header { display: flex; align-items: center; justify-content: space-between; }
.file-manager { display: flex; }
.tree-panel { flex: 1; min-width: 300px; }
</style>
