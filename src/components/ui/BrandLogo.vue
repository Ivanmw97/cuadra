<template>
  <svg role="img" aria-label="Cuadra" :width="size" :height="size" viewBox="0 0 32 32">
    <rect width="32" height="32" rx="9" :class="inverted ? 'fill-white' : 'fill-accent'" />
    <rect x="8" y="8" width="16" height="16" rx="3" fill="none" :class="stroke" stroke-width="2.4" />
    <path d="M8 20 20 8" :class="stroke" stroke-width="2.4" stroke-linecap="round" />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{ size?: number; inverted?: boolean }>(), { size: 32 });

const stroke = computed(() => (props.inverted ? 'stroke-brand-deep' : 'stroke-on-accent'));
</script>
