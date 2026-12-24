<template>
  <div class="flex flex-wrap">
    <button
      v-for="index in 8"
      :key="index"
      type="button"
      :aria-pressed="model === index - 1"
      :aria-label="`Color ${index}`"
      class="group flex size-11 items-center justify-center rounded-full"
      @click="model = index - 1"
    >
      <span
        :class="['size-9 rounded-full ring-2 ring-offset-2 ring-offset-surface transition', model === index - 1 ? 'ring-ink' : 'ring-transparent group-hover:ring-line']"
        :style="{ background: `var(--cat-${index - 1})` }"
      />
    </button>
  </div>
</template>

<script setup lang="ts">
// Cada botón mide 44 px para poder pulsarlo con el dedo; el círculo visible sigue siendo de 36 px.
const model = defineModel<number>({ required: true });
</script>
