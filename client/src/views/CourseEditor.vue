<template>
  <div>
    <h2>{{ isEdit ? '编辑课程' : '新增课程' }}</h2>
    <n-card style="max-width: 700px; margin-top: 16px">
      <CourseForm
        :initial-data="courseData"
        :is-edit="isEdit"
        :saving="saving"
        @submit="handleSubmit"
        @update:zip-file="handleZipFile"
      />
    </n-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NCard, useMessage } from 'naive-ui';
import CourseForm from '../components/CourseForm.vue';
import api from '../api/index.js';

const route = useRoute();
const router = useRouter();
const message = useMessage();
const isEdit = computed(() => !!route.params.name);
const courseData = ref({});
const saving = ref(false);
const zipFile = ref(null);

function handleZipFile(file) {
  zipFile.value = file;
}

onMounted(async () => {
  if (isEdit.value) {
    try {
      const res = await api.get(`/courses/${encodeURIComponent(route.params.name)}`);
      courseData.value = res.data.data;
    } catch (e) {
      message.error('加载课程失败');
    }
  }
});

async function handleSubmit(formData) {
  saving.value = true;
  try {
    if (isEdit.value) {
      const payload = {
        title: formData.title,
        code: formData.code,
        category: formData.category,
      };
      if (formData.grade) {
        payload.grade = parseInt(formData.grade);
      }
      const encodedName = encodeURIComponent(route.params.name);
      await api.put(`/courses/${encodedName}`, payload);
      await api.put(`/courses/${encodedName}/readme`, { content: formData.comment });
      message.success('课程已更新');
    } else {
      const fd = new FormData();
      fd.append('name', formData.name);
      fd.append('title', formData.title);
      fd.append('code', formData.code);
      fd.append('category', formData.category);
      if (formData.grade) {
        fd.append('grade', formData.grade);
      }
      fd.append('comment', formData.comment || '');
      if (zipFile.value && zipFile.value.file) {
        fd.append('zipfile', zipFile.value.file);
      }

      const res = await api.post('/courses', fd);
      if (res.data.extracted !== undefined) {
        message.success(`课程已创建，导入了 ${res.data.extracted} 个文件`);
      } else {
        message.success('课程已创建');
      }
    }
    router.push('/courses');
  } catch (e) {
    message.error(e.response?.data?.error || '保存失败');
  } finally {
    saving.value = false;
  }
}
</script>
