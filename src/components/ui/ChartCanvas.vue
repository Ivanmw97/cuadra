<template>
  <div class="relative" :style="{ height: height === 'fill' ? '100%' : `${height}px` }">
    <canvas ref="canvas" role="img" :aria-label="label" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Filler, Legend, LineController,
  LineElement, LinearScale, PointElement, Tooltip, type ChartConfiguration
} from 'chart.js';

Chart.register(
  ArcElement, BarController, BarElement, CategoryScale, DoughnutController, Filler, Legend, LineController,
  LineElement, LinearScale, PointElement, Tooltip
);

const props = withDefaults(defineProps<{
  build: () => ChartConfiguration;
  label: string;
  height?: number | 'fill';
}>(), { height: 220 });

const canvas = ref<HTMLCanvasElement>();
let chart: Chart | undefined;
let observer: MutationObserver | undefined;

function render() {
  if (!canvas.value) return;
  chart?.destroy();
  chart = new Chart(canvas.value, props.build());
}

onMounted(() => {
  render();
  // Los colores salen de variables CSS: hay que repintar al cambiar entre claro y oscuro.
  observer = new MutationObserver(render);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
});

watch(() => props.build, render);

onBeforeUnmount(() => {
  observer?.disconnect();
  chart?.destroy();
});
</script>
