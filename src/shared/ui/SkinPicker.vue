<template>
  <fieldset class="flex flex-col gap-2">
    <legend class="text-[13px] font-medium text-ink">{{ label }}</legend>
    <div :class="['grid gap-2', wide ? 'grid-cols-2' : 'grid-cols-4 max-[360px]:grid-cols-3']">
      <button
        v-for="option in ART_SETS[set]"
        :key="option.id"
        type="button"
        :aria-pressed="model === option.id"
        :aria-label="option.name"
        :title="option.name"
        :class="['rounded-2xl p-0.5 ring-2 transition', model === option.id ? 'ring-accent' : 'ring-transparent hover:ring-line']"
        @click="model = option.id"
      >
        <CardArt :skin-id="option.id" :set="set" :class="wide ? 'aspect-[4/1] max-sm:aspect-[3/1]' : 'aspect-[16/10]'" />
      </button>
    </div>
    <p class="text-xs text-muted">{{ artOf(set, model).name }}</p>
  </fieldset>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import CardArt from './CardArt.vue';
import { ART_SETS, artOf, type ArtSet } from '../lib/artSets';

const model = defineModel<string>({ required: true });
const props = withDefaults(defineProps<{ label?: string; set?: ArtSet }>(), { label: 'Diseño', set: 'card' });
const wide = computed(() => props.set === 'loan');
</script>
