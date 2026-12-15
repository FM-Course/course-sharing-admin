<template>
  <div class="login-container">
    <n-card class="login-card" title="CourseSharing 管理后台">
      <n-form @submit.prevent="handleLogin">
        <n-form-item label="管理密码">
          <n-input
            v-model:value="password"
            type="password"
            placeholder="请输入管理密码"
            :disabled="submitting"
            @keyup.enter="handleLogin"
          />
        </n-form-item>
        <n-button
          type="primary"
          block
          :loading="submitting"
          @click="handleLogin"
        >
          登录
        </n-button>
        <p v-if="error" class="error-msg">{{ error }}</p>
      </n-form>
    </n-card>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { NCard, NForm, NFormItem, NInput, NButton } from 'naive-ui';
import { useAuthStore } from '../stores/auth.js';

const router = useRouter();
const auth = useAuthStore();

const password = ref('');
const submitting = ref(false);
const error = ref('');

async function handleLogin() {
  error.value = '';
  submitting.value = true;
  try {
    await auth.login(password.value);
    router.push(auth.getRedirect());
  } catch (err) {
    error.value = err.response?.data?.error || '登录失败';
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.login-container {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f5f7fa;
}
.login-card {
  width: 380px;
}
.error-msg {
  color: #d03050;
  text-align: center;
  margin-top: 12px;
}
</style>
