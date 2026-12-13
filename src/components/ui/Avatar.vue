<template>
  <img
    v-if="photo"
    :src="photo"
    :alt="name"
    :title="name"
    class="inline-block shrink-0 rounded-full border-2 border-surface object-cover"
    :style="{ width: `${size}px`, height: `${size}px` }"
  />
  <svg
    v-else-if="illustration"
    viewBox="0 0 96 96"
    class="inline-block shrink-0 rounded-full border-2 border-surface"
    :style="{ width: `${size}px`, height: `${size}px` }"
    role="img"
    :aria-label="name"
    v-html="illustration.svg"
  />
  <span
    v-else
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
import { avatarById } from '../../lib/avatars';

const props = withDefaults(defineProps<{ name: string; size?: number; colorIndex?: number; photo?: string | null; avatarId?: string | null }>(), { size: 32, colorIndex: 0, photo: null, avatarId: null });

const illustration = computed(() => avatarById(props.avatarId));

const initials = computed(() =>
  props.name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || '?'
);
</script>
