<template>
  <div role="group" :aria-label="label" class="inline-flex gap-1 rounded-xl border border-line bg-hover p-1">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :aria-pressed="model === option.value"
      :class="[
        'min-h-9 rounded-lg px-3.5 text-[13px] font-semibold transition',
        model === option.value ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
      ]"
      @click="model = option.value"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
const model = defineModel<string>({ required: true });

defineProps<{
  label: string;
  options: { value: string; label: string }[];
}>();
</script>
