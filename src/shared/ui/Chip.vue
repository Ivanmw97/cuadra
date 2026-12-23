<template>
  <span :class="['inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone]]">
    <slot />
  </span>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ tone?: 'good' | 'warn' | 'bad' | 'neutral' }>(), { tone: 'good' });

const tones = {
  good: 'bg-accent-soft text-accent',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-neg-soft text-neg',
  neutral: 'bg-hover text-muted'
};
</script>
