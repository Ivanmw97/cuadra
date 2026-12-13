<template>
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    class="m-auto w-[calc(100%-2rem)] overflow-visible rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/50"
    :class="wide ? 'max-w-2xl' : 'max-w-md'"
    @close="open = false"
    @click="onBackdropClick"
  >
    <div class="flex max-h-[calc(100dvh-2rem)] flex-col gap-5 overflow-y-auto overscroll-contain p-6">
      <div class="flex items-start gap-3">
        <h2 :id="titleId" class="flex-1 font-display text-xl font-bold">{{ title }}</h2>
        <button type="button" class="-m-2 flex size-11 items-center justify-center rounded-xl text-muted hover:bg-hover" aria-label="Cerrar" @click="open = false">
          <X :size="18" aria-hidden="true" />
        </button>
      </div>
      <slot />
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { X } from '@lucide/vue';

const open = defineModel<boolean>({ default: false });

defineProps<{ title: string; wide?: boolean }>();

const dialog = ref<HTMLDialogElement>();
const titleId = useId();

// El fondo no debe moverse mientras la ventana está abierta.
let locked = false;
function setScrollLock(on: boolean) {
  if (on === locked) return;
  locked = on;
  const count = Number(document.documentElement.dataset.modals ?? 0) + (on ? 1 : -1);
  document.documentElement.dataset.modals = String(Math.max(0, count));
  document.documentElement.style.overflow = count > 0 ? 'hidden' : '';
}

function sync() {
  const el = dialog.value;
  if (!el) return;
  if (open.value && !el.open) el.showModal();
  if (!open.value && el.open) el.close();
  setScrollLock(open.value);
}

function onBackdropClick(event: MouseEvent) {
  if (event.target === dialog.value) open.value = false;
}

watch(open, sync);
onMounted(sync);
onBeforeUnmount(() => setScrollLock(false));
</script>
