<template>
  <span class="inline-block size-2.5 shrink-0 rounded-full" :style="{ background: `var(--cat-${color % 8})` }" aria-hidden="true" />
</template>

<script setup lang="ts">
defineProps<{ color: number }>();
</script>
