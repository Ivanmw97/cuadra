<template>
  <fieldset class="flex flex-col gap-2">
    <legend class="text-[13px] font-medium text-ink">{{ label }}</legend>
    <div class="grid grid-cols-4 gap-2">
      <button
        v-for="option in CARD_SKINS"
        :key="option.id"
        type="button"
        :aria-pressed="model === option.id"
        :aria-label="option.name"
        :title="option.name"
        :class="['rounded-2xl p-0.5 ring-2 transition', model === option.id ? 'ring-accent' : 'ring-transparent hover:ring-line']"
        @click="model = option.id"
      >
        <CardArt :skin-id="option.id" class="aspect-[16/10]" />
      </button>
    </div>
    <p class="text-xs text-muted">{{ skinOf(model).name }}</p>
  </fieldset>
</template>

<script setup lang="ts">
import CardArt from './CardArt.vue';
import { CARD_SKINS, skinOf } from '../../lib/cardSkins';

const model = defineModel<string>({ required: true });
withDefaults(defineProps<{ label?: string }>(), { label: 'Diseño' });
</script>
