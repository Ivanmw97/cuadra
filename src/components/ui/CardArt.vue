<template>
  <div class="relative flex flex-col overflow-hidden rounded-2xl" :style="{ background: skin.background, color: skin.text }">
    <span
      v-if="skin.shine"
      class="pointer-events-none absolute inset-0"
      style="background: linear-gradient(115deg, transparent 30%, rgba(255, 255, 255, 0.12) 48%, rgba(255, 255, 255, 0.03) 54%, transparent 70%)"
      aria-hidden="true"
    />
    <div class="relative flex flex-1 flex-col justify-between gap-3 p-5">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { skinOf } from '../../lib/cardSkins';

const props = defineProps<{ skinId?: string }>();
const skin = computed(() => skinOf(props.skinId));
</script>
