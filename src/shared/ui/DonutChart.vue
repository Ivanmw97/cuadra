<template>
  <svg role="img" :aria-label="label" :width="size" :height="size" viewBox="0 0 140 140" class="donut shrink-0">
    <circle cx="70" cy="70" r="54" fill="none" stroke="var(--line)" stroke-width="18" />
    <circle
      v-for="slice in slices"
      :key="slice.key"
      cx="70" cy="70" r="54" fill="none" stroke-width="18"
      :stroke="`var(--cat-${slice.color % 8})`"
      :stroke-dasharray="`${slice.length} ${circumference - slice.length}`"
      :stroke-dashoffset="-slice.offset"
      transform="rotate(-90 70 70)"
    />
    <text x="70" y="66" text-anchor="middle" font-family="Space Grotesk Variable, sans-serif" font-weight="700" font-size="17" fill="var(--ink)">{{ centerValue }}</text>
    <text x="70" y="84" text-anchor="middle" font-family="Inter Variable, sans-serif" font-size="9.5" fill="var(--muted)">{{ centerLabel }}</text>
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{
  items: { key: string; value: number; color: number }[];
  label: string;
  centerValue: string;
  centerLabel: string;
  size?: number;
}>(), { size: 176 });

const circumference = 2 * Math.PI * 54;

const slices = computed(() => {
  const total = props.items.reduce((sum, i) => sum + i.value, 0) || 1;
  let offset = 0;
  return props.items.map(item => {
    // Un pequeño hueco entre porciones las separa visualmente como en el diseño.
    const length = Math.max((item.value / total) * circumference - 1.5, 0);
    const slice = { key: item.key, color: item.color, length, offset };
    offset += (item.value / total) * circumference;
    return slice;
  });
});
</script>
