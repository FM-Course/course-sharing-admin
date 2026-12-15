<template>
  <div>
    <h2>仪表盘</h2>
    <n-grid :cols="3" :x-gap="16" style="margin-top: 16px">
      <n-grid-item>
        <n-card>
          <n-statistic label="课程总数" :value="totalCourses" />
        </n-card>
      </n-grid-item>
      <n-grid-item v-for="cat in categories" :key="cat.key">
        <n-card>
          <n-statistic :label="cat.label" :value="cat.count" />
        </n-card>
      </n-grid-item>
    </n-grid>

    <n-grid :cols="2" :x-gap="16" style="margin-top: 24px">
      <n-grid-item>
        <n-card title="每日访问次数">
          <template #header-extra>
            <n-button-group size="small">
              <n-button :type="days === 7 ? 'primary' : 'default'" @click="days = 7; loadStats()">7天</n-button>
              <n-button :type="days === 30 ? 'primary' : 'default'" @click="days = 30; loadStats()">30天</n-button>
            </n-button-group>
          </template>
          <LineChart :data="stats" field="visits" color="#3eaf7c" :loading="statsLoading" />
        </n-card>
      </n-grid-item>
      <n-grid-item>
        <n-card title="每日下载次数">
          <template #header-extra>
            <n-button-group size="small">
              <n-button :type="days === 7 ? 'primary' : 'default'" @click="days = 7; loadStats()">7天</n-button>
              <n-button :type="days === 30 ? 'primary' : 'default'" @click="days = 30; loadStats()">30天</n-button>
            </n-button-group>
          </template>
          <LineChart :data="stats" field="downloads" color="#2080f0" :loading="statsLoading" />
        </n-card>
      </n-grid-item>
    </n-grid>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { NGrid, NGridItem, NCard, NStatistic, NButtonGroup, NButton } from 'naive-ui';
import api from '../api/index.js';
import LineChart from '../components/LineChart.vue';

const categoryMap = {
  MR: 'Major Require',
  ME: 'Major Elective',
  FE: 'Free Elective',
  GE: 'General Education',
  UC: 'University Core',
  Other: 'Other Materials',
};

const totalCourses = ref(0);
const categories = ref([]);
const stats = ref([]);
const statsLoading = ref(false);
const days = ref(7);

async function loadStats() {
  statsLoading.value = true;
  try {
    const res = await api.get('/stats/daily', { params: { days: days.value } });
    stats.value = res.data.data;
  } catch (e) {
    console.error(e);
  } finally {
    statsLoading.value = false;
  }
}

onMounted(async () => {
  try {
    const res = await api.get('/courses');
    const courses = res.data.data;
    totalCourses.value = courses.length;

    const counts = {};
    for (const c of courses) {
      counts[c.category] = (counts[c.category] || 0) + 1;
    }
    categories.value = Object.keys(categoryMap)
      .filter(k => counts[k])
      .map(k => ({ key: k, label: categoryMap[k], count: counts[k] }));
  } catch (e) {
    console.error(e);
  }
  loadStats();
});
</script>
