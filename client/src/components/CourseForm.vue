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
      <div class="zip-upload-area">
        <n-alert type="warning" title="压缩包格式要求">
          <div>请不要压缩整个外层课程文件夹。正确做法：进入课程资料文件夹，选中里面的子文件夹或文件后直接压缩。</div>
          <div>错误示例：压缩“Advanced Numerical Method/”整个文件夹，解压后会变成 <code>&lt;课程名&gt;/&lt;课程名&gt;/</code> 嵌套，系统会拒绝该压缩包。</div>
          <div>内容文件夹命名规范：<strong>内容类型-年份学期</strong>，例如 <code>Slides-25fall</code>、<code>Assignments-24fall</code>、<code>Notes-25fall</code>。</div>
        </n-alert>
        <n-upload
          accept=".zip"
          :max="1"
          :default-file-list="zipFileList"
          @change="handleZipChange"
        >
          <n-button>选择 ZIP 文件（可选）</n-button>
        </n-upload>
        <span class="hint">支持上传 ZIP 压缩包批量导入课程资料，最大 500MB；仅包含单个顶层文件夹的压缩包将被拒绝</span>
      </div>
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
import { NAlert, NForm, NFormItem, NInput, NSelect, NButton, NSpace, NUpload } from 'naive-ui';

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
.hint { font-size: 12px; color: #999; margin-left: 8px; display: block; margin-top: 8px; }
.zip-upload-area { width: 100%; display: flex; flex-direction: column; gap: 10px; }
.zip-upload-area code { padding: 1px 4px; border-radius: 3px; background: rgba(0, 0, 0, 0.06); }
</style>
