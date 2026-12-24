<template>
  <header class="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-3">
    <div class="flex min-w-60 flex-1 flex-col gap-1">
      <h1 class="font-display text-3xl font-bold leading-tight text-ink">{{ title }}</h1>
      <p v-if="subtitle" class="text-sm text-muted">{{ subtitle }}</p>
    </div>
    <div class="flex flex-wrap items-center gap-2.5 max-sm:w-full">
      <slot />
    </div>
  </header>
</template>

<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>();
</script>
