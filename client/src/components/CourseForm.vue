<template>
  <n-form ref="formRef" :model="form" :rules="rules" label-width="100">
    <n-form-item label="课程名称" path="title">
      <n-input v-model:value="form.title" placeholder="如 Investments" />
    </n-form-item>
    <n-form-item label="课程代码" path="code">
      <n-input v-model:value="form.code" placeholder="如 FINM3093" />
    </n-form-item>
    <n-form-item label="分类" path="category">
      <n-select v-model:value="form.category" :options="categoryOptions" />
    </n-form-item>
    <n-form-item label="修读年级" path="grade">
      <n-input v-model:value="form.grade" placeholder="如 2" />
      <span class="hint">如有多个年级可选，以最小的为准。Rank 由系统自动生成（分类+年级+序号）</span>
    </n-form-item>
    <n-form-item label="评论" path="comment">
      <n-input
        v-model:value="form.comment"
        type="textarea"
        :rows="5"
        placeholder="课程评论（可选，支持 Markdown）"
      />
    </n-form-item>
    <n-form-item v-if="!isEdit" label="导入资料">
      <n-upload
        accept=".zip"
        :max="1"
        :default-file-list="zipFileList"
        @change="handleZipChange"
      >
        <n-button>选择 ZIP 文件（可选）</n-button>
      </n-upload>
      <span class="hint">支持上传 ZIP 压缩包批量导入课程资料，最大 500MB</span>
    </n-form-item>
    <n-form-item>
      <n-space>
        <n-button type="primary" :loading="saving" @click="handleSubmit">保存</n-button>
        <n-button @click="$router.back()">取消</n-button>
      </n-space>
    </n-form-item>
  </n-form>
</template>

<script setup>
import { ref, watch } from 'vue';
import { NForm, NFormItem, NInput, NSelect, NButton, NSpace, NUpload } from 'naive-ui';

const props = defineProps({
  initialData: { type: Object, default: () => ({}) },
  isEdit: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
});

const emit = defineEmits(['submit', 'update:zipFile']);

const zipFileList = ref([]);

function handleZipChange({ file, fileList }) {
  zipFileList.value = fileList;
  emit('update:zipFile', fileList.length > 0 ? file : null);
}

const formRef = ref(null);

const categoryOptions = [
  { label: 'Major Require (MR)', value: 'MR' },
  { label: 'Major Elective (ME)', value: 'ME' },
  { label: 'Free Elective (FE)', value: 'FE' },
  { label: 'General Education (GE)', value: 'GE' },
  { label: 'University Core (UC)', value: 'UC' },
  { label: 'Other Materials (Other)', value: 'Other' },
];

const form = ref({
  title: '',
  code: '',
  category: 'Other',
  grade: '',
  comment: '',
});

function extractGrade(rank) {
  const parts = String(rank || '').split('.');
  return parts.length >= 2 ? parts[1] : '';
}

watch(() => props.initialData, (data) => {
  form.value = {
    title: data.title || '',
    code: data.code || '',
    category: data.category || 'Other',
    grade: data.grade || extractGrade(data.rank),
    comment: data.comment || data.readmeContent || '',
  };
}, { immediate: true });

const rules = {
  title: [{ required: true, message: '请输入课程名称' }],
  code: [{ required: true, message: '请输入课程代码' }],
  category: [{ required: true, message: '请选择分类' }],
};

function handleSubmit() {
  formRef.value?.validate((errors) => {
    if (!errors) {
      const name = form.value.title.trim().replace(/\s+/g, '-');
      const grade = parseInt(form.value.grade) || undefined;
      emit('submit', { ...form.value, name, grade });
    }
  });
}
</script>

<style scoped>
.hint { font-size: 12px; color: #999; margin-left: 8px; }
</style>
