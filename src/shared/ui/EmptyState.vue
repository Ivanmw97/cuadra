<template>
  <div class="flex flex-col items-center gap-3 px-4 py-10 text-center">
    <span class="flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
      <component :is="icon" :size="22" aria-hidden="true" />
    </span>
    <h3 class="font-display text-base font-semibold text-ink">{{ title }}</h3>
    <p v-if="text" class="max-w-sm text-sm text-muted">{{ text }}</p>
    <slot />
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue';

defineProps<{ icon: Component; title: string; text?: string }>();
</script>
