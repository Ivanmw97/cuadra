<template>
  <div :class="['rounded-2xl border border-line bg-surface', padded ? 'p-5 sm:p-6' : '']">
    <slot />
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ padded?: boolean }>(), { padded: true });
</script>
