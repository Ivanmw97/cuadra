<template>
  <svg role="img" aria-label="Cuadra" :width="size" :height="size" viewBox="0 0 32 32">
    <rect width="32" height="32" rx="9" class="fill-accent" />
    <rect x="8" y="8" width="16" height="16" rx="3" fill="none" class="stroke-on-accent" stroke-width="2.4" />
    <path d="M8 20 20 8" class="stroke-on-accent" stroke-width="2.4" stroke-linecap="round" />
  </svg>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 32 });
</script>
