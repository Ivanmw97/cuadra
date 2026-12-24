<template>
  <div class="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface">
    <button type="button" class="flex size-11 items-center justify-center text-muted hover:text-ink max-sm:size-10" aria-label="Mes anterior" @click="model = shiftMonth(model, -1)">
      <ChevronLeft :size="18" aria-hidden="true" />
    </button>
    <span class="min-w-32 px-1.5 text-center text-sm font-semibold max-sm:min-w-24" aria-live="polite">{{ monthLabel(model) }}</span>
    <button type="button" class="flex size-11 items-center justify-center text-muted hover:text-ink max-sm:size-10" aria-label="Mes siguiente" @click="model = shiftMonth(model, 1)">
      <ChevronRight :size="18" aria-hidden="true" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { monthLabel, shiftMonth } from '../lib/dates';

const model = defineModel<string>({ required: true });
</script>
