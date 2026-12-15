<template>
  <div class="line-chart-wrapper">
    <n-spin :show="loading">
      <svg ref="svgRef" :viewBox="`0 0 ${W} ${H}`" class="chart-svg">
        <!-- 网格线 -->
        <line
          v-for="(y, i) in yTicks" :key="'g' + i"
          :x1="PADL" :y1="y.y" :x2="W - PADR" :y2="y.y"
          stroke="var(--n-border-color)" stroke-width="0.5"
        />
        <!-- Y 轴标签 -->
        <text
          v-for="(y, i) in yTicks" :key="'yl' + i"
          :x="PADL - 6" :y="y.y + 4" text-anchor="end" class="tick-label"
        >{{ y.label }}</text>
        <!-- X 轴标签 -->
        <text
          v-for="(p, i) in xLabels" :key="'xl' + i"
          :x="p.x" :y="H - PADB + 16" text-anchor="middle" class="tick-label"
        >{{ p.label }}</text>
        <!-- 折线 -->
        <polyline
          v-if="points.length" :points="points" fill="none"
          :stroke="color" stroke-width="2" stroke-linejoin="round"
        />
        <!-- 数据点 -->
        <circle
          v-for="(p, i) in dots" :key="'d' + i"
          :cx="p.x" :cy="p.y" r="3" :fill="color"
        />
      </svg>
    </n-spin>
    <div v-if="!loading && !points.length" class="chart-empty">暂无数据</div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { NSpin } from 'naive-ui';

const props = defineProps({
  data: { type: Array, required: true },
  field: { type: String, required: true },
  color: { type: String, default: '#3eaf7c' },
  loading: { type: Boolean, default: false },
});

const W = 600;
const H = 240;
const PADL = 46;
const PADR = 16;
const PADT = 20;
const PADB = 28;
const TICKS = 4;

const maxVal = computed(() => {
  if (!props.data.length) return 1;
  const m = Math.max(...props.data.map((d) => d[props.field]), 1);
  // 向上取整到 nice number
  const mag = 10 ** Math.floor(Math.log10(m));
  return Math.ceil(m / mag) * mag || mag;
});

const yTicks = computed(() => {
  const ticks = [];
  for (let i = 0; i <= TICKS; i++) {
    const val = Math.round((maxVal.value / TICKS) * i);
    const y = H - PADB - ((H - PADT - PADB) / TICKS) * i;
    ticks.push({ y, label: String(val) });
  }
  return ticks;
});

const xLabels = computed(() => {
  if (!props.data.length) return [];
  const plotW = W - PADL - PADR;
  // 均匀选取最多 6 个标签
  const step = Math.max(1, Math.ceil(props.data.length / 6));
  return props.data
    .filter((_, i) => i % step === 0 || i === props.data.length - 1)
    .map((d, i, arr) => {
      const idx = props.data.indexOf(d);
      return {
        label: d.date.slice(5), // MM-DD
        x: PADL + (plotW / Math.max(props.data.length - 1, 1)) * idx,
      };
    });
});

const dots = computed(() => {
  if (!props.data.length) return [];
  const plotW = W - PADL - PADR;
  const plotH = H - PADT - PADB;
  return props.data.map((d, i) => ({
    x: PADL + (plotW / Math.max(props.data.length - 1, 1)) * i,
    y: H - PADB - (d[props.field] / maxVal.value) * plotH,
  }));
});

const points = computed(() => dots.value.map((d) => `${d.x},${d.y}`).join(' '));
</script>

<style scoped>
.line-chart-wrapper { min-height: 260px; position: relative; }
.chart-svg { width: 100%; height: auto; }
.tick-label { font-size: 11px; fill: var(--n-text-color-2); }
.chart-empty {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: var(--n-text-color-3);
  font-size: 14px;
}
</style>
