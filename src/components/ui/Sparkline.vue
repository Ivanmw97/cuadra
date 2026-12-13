<template>
  <svg aria-hidden="true" :width="width" :height="height" :viewBox="`0 0 ${width} ${height}`" class="shrink-0">
    <polyline class="spark" pathLength="1" :points="points" fill="none" :stroke="color" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{ values: number[]; color: string; width?: number; height?: number }>(), { width: 110, height: 38 });

const points = computed(() => {
  const pad = 2;
  const series = props.values.length > 1 ? props.values : [0, ...props.values, ...(props.values.length ? [] : [0])];
  const min = Math.min(...series);
  const max = Math.max(...series);
  const range = max - min || 1;
  const step = (props.width - pad * 2) / (series.length - 1);
  return series
    .map((v, i) => `${(pad + i * step).toFixed(1)},${(props.height - pad - ((v - min) / range) * (props.height - pad * 2)).toFixed(1)}`)
    .join(' ');
});
</script>
