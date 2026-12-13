<template>
  <span
    :class="['inline-flex shrink-0 items-center justify-center rounded-xl', size === 'sm' ? 'size-7' : 'size-9']"
    :style="{ background: `color-mix(in srgb, var(--cat-${color % 8}) 16%, transparent)`, color: `var(--cat-${color % 8})` }"
    aria-hidden="true"
  >
    <component :is="iconComponent(icon)" :size="size === 'sm' ? 15 : 18" />
  </span>
</template>

<script setup lang="ts">
import { iconComponent } from '../../lib/icons';

withDefaults(defineProps<{ icon?: string; color: number; size?: 'sm' | 'md' }>(), { size: 'md' });
</script>
