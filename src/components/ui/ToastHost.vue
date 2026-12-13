<template>
  <div class="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
    <div
      v-for="toast in toasts"
      :key="toast.id"
      :role="toast.kind === 'error' ? 'alert' : 'status'"
      :class="[
        'pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg',
        toast.kind === 'error' ? 'border-neg bg-neg-soft text-neg' : 'border-line bg-surface text-ink'
      ]"
    >
      <CircleAlert v-if="toast.kind === 'error'" :size="18" aria-hidden="true" />
      <Check v-else :size="18" class="text-accent" aria-hidden="true" />
      <span class="flex-1">{{ toast.message }}</span>
      <button type="button" class="-m-2 flex size-10 items-center justify-center rounded-lg hover:bg-hover" aria-label="Cerrar aviso" @click="dismiss(toast.id)">
        <X :size="16" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Check, CircleAlert, X } from '@lucide/vue';
import { useToast } from '../../composables/useToast';

const { toasts, dismiss } = useToast();
</script>
