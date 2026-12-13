<template>
  <div class="flex flex-col gap-1.5">
    <label :for="id" class="text-[13px] font-medium text-ink">{{ label }}</label>
    <select
      :id="id"
      v-model="model"
      class="min-h-11.5 w-full rounded-xl border border-line bg-bg px-3 text-[15px] text-ink"
    >
      <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue';

const model = defineModel<string>({ default: '' });

defineProps<{
  label: string;
  options: { value: string; label: string }[];
}>();

const id = useId();
</script>
