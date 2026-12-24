<template>
  <fieldset class="flex flex-col gap-2">
    <legend class="text-[13px] font-medium text-ink">{{ label }}</legend>
    <div class="grid grid-cols-5 gap-1.5 min-[360px]:grid-cols-6 sm:grid-cols-9">
      <button
        v-for="option in ICON_LIST"
        :key="option.id"
        type="button"
        :aria-pressed="model === option.id"
        :aria-label="option.name"
        :title="option.name"
        :class="['flex size-11 items-center justify-center rounded-xl border transition', model === option.id ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:bg-hover']"
        @click="model = option.id"
      >
        <component :is="iconComponent(option.id)" :size="18" aria-hidden="true" />
      </button>
    </div>
  </fieldset>
</template>

<script setup lang="ts">
import { ICON_LIST, iconComponent } from '../lib/icons';

const model = defineModel<string>({ required: true });
withDefaults(defineProps<{ label?: string }>(), { label: 'Icono' });
</script>
