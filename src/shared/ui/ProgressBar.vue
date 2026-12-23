<template>
  <div
    role="progressbar"
    :aria-valuenow="Math.round(percent)"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-label="label"
    class="h-2 overflow-hidden rounded-full bg-hover"
  >
    <div class="bar-fill h-full rounded-full transition-[width]" :class="tones[tone]" :style="{ width: `${Math.min(percent, 100)}%` }" />
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  percent: number;
  tone?: 'good' | 'warn' | 'bad';
  label: string;
}>(), { tone: 'good' });

const tones = { good: 'bg-accent', warn: 'bg-warn', bad: 'bg-neg' };
</script>
