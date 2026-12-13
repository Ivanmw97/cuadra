<template>
  <span
    class="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-surface font-semibold text-white"
    :style="{ width: `${size}px`, height: `${size}px`, background: `var(--cat-${colorIndex % 8})`, fontSize: `${Math.round(size * 0.38)}px` }"
    :title="name"
    role="img"
    :aria-label="name"
  >
    {{ initials }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{ name: string; size?: number; colorIndex?: number }>(), { size: 32, colorIndex: 0 });

const initials = computed(() =>
  props.name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || '?'
);
</script>
