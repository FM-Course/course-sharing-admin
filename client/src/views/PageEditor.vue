<template>
  <div>
    <div class="page-header">
      <n-button text @click="router.push('/pages')">← 返回页面列表</n-button>
    </div>

    <h2>编辑页面：{{ pageTitle }}</h2>

    <n-card style="max-width: 900px; margin-top: 16px">
      <n-form label-placement="top">
        <n-form-item label="Markdown 内容">
          <n-input
            v-model:value="content"
            type="textarea"
            :autosize="{ minRows: 20, maxRows: 40 }"
            placeholder="加载中..."
          />
        </n-form-item>

        <n-space>
          <n-button type="primary" :loading="saving" @click="handleSave">保存</n-button>
          <n-button @click="router.push('/pages')">取消</n-button>
        </n-space>
      </n-form>
    </n-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NCard, NForm, NFormItem, NInput, NButton, NSpace, useMessage } from 'naive-ui';
import api from '../api/index.js';

const route = useRoute();
const router = useRouter();
const message = useMessage();

const pageTitle = ref('');
const content = ref('');
const saving = ref(false);

onMounted(async () => {
  try {
    const res = await api.get(`/pages/${encodeURIComponent(route.params.name)}`);
    pageTitle.value = res.data.data.title;
    content.value = res.data.data.content;
  } catch (e) {
    message.error('加载页面失败');
  }
});

async function handleSave() {
  saving.value = true;
  try {
    await api.put(`/pages/${encodeURIComponent(route.params.name)}`, { content: content.value });
    message.success('页面已保存');
  } catch (e) {
    message.error(e.response?.data?.error || '保存失败');
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.page-header { margin-bottom: 8px; }
h2 { margin: 0; }
</style>
