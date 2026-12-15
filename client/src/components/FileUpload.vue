<template>
  <n-modal :show="show" @update:show="$emit('update:show', $event)" preset="card" title="上传文件" style="width: 500px">
    <n-upload
      multiple
      :action="uploadUrl"
      :headers="{}"
      with-credentials
      @finish="handleFinish"
    >
      <n-button>选择文件</n-button>
    </n-upload>
    <template #footer>
      <n-space justify="end">
        <n-button @click="$emit('update:show', false)">关闭</n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<script setup>
import { computed } from 'vue';
import { NModal, NUpload, NButton, NSpace } from 'naive-ui';

const props = defineProps({
  show: Boolean,
  courseName: String,
  currentPath: String,
});

const emit = defineEmits(['update:show', 'uploaded']);

const uploadUrl = computed(() => {
  const apiBase = `${import.meta.env.BASE_URL}api`.replace(/\/+$/, '');
  const base = `${apiBase}/courses/${encodeURIComponent(props.courseName)}/files/upload`;
  return props.currentPath ? `${base}?path=${encodeURIComponent(props.currentPath)}` : base;
});

function handleFinish() {
  emit('uploaded');
}
</script>
