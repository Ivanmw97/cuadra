<template>
  <div ref="root" class="relative flex flex-col gap-1.5">
    <span :id="`${id}-label`" class="text-[13px] font-medium text-ink" :class="{ 'sr-only': hideLabel }">{{ label }}</span>
    <button
      :id="id"
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="`${id}-list`"
      :aria-labelledby="`${id}-label ${id}`"
      class="flex min-h-11.5 w-full items-center justify-between gap-2 rounded-xl border border-line bg-bg px-3.5 text-left text-[15px] text-ink hover:border-muted"
      @click="toggle"
      @keydown="onButtonKey"
    >
      <span class="truncate">{{ selectedLabel }}</span>
      <ChevronDown :size="16" :class="['shrink-0 text-muted transition-transform', open ? 'rotate-180' : '']" aria-hidden="true" />
    </button>

    <ul
      v-if="open"
      :id="`${id}-list`"
      role="listbox"
      tabindex="-1"
      class="absolute inset-x-0 z-50 max-h-60 overflow-auto rounded-xl border border-line bg-surface p-1 shadow-lg"
      :class="openUp ? 'bottom-full mb-1' : 'top-full mt-1'"
      @keydown="onListKey"
    >
      <li
        v-for="(option, index) in options"
        :id="`${id}-opt-${index}`"
        :key="option.value"
        role="option"
        :aria-selected="option.value === model"
        :class="[
          'flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 text-sm',
          index === active ? 'bg-hover' : '',
          option.value === model ? 'font-semibold text-accent' : 'text-ink'
        ]"
        @mouseenter="active = index"
        @click="choose(option.value)"
      >
        <span class="truncate">{{ option.label }}</span>
        <Check v-if="option.value === model" :size="14" aria-hidden="true" />
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { Check, ChevronDown } from '@lucide/vue';

const model = defineModel<string>({ default: '' });

const props = defineProps<{
  label: string;
  hideLabel?: boolean;
  options: { value: string; label: string }[];
}>();

const id = useId();
const root = ref<HTMLElement>();
const open = ref(false);
const active = ref(0);
const openUp = ref(false);

const selectedLabel = computed(() => props.options.find(o => o.value === model.value)?.label ?? 'Elegir…');

async function show() {
  active.value = Math.max(0, props.options.findIndex(o => o.value === model.value));
  // Sin sitio debajo (formularios al pie de la ventana) el listado se abre hacia arriba.
  const rect = root.value?.getBoundingClientRect();
  openUp.value = !!rect && window.innerHeight - rect.bottom < 260 && rect.top > 260;
  open.value = true;
  await nextTick();
  root.value?.querySelector<HTMLElement>('[role="listbox"]')?.focus();
}

function close(returnFocus = false) {
  open.value = false;
  if (returnFocus) root.value?.querySelector<HTMLElement>('button')?.focus();
}

function toggle() {
  if (open.value) close();
  else show();
}

function choose(value: string) {
  model.value = value;
  close(true);
}

function onButtonKey(event: KeyboardEvent) {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    show();
  }
}

function onListKey(event: KeyboardEvent) {
  const last = props.options.length - 1;
  if (event.key === 'ArrowDown') active.value = Math.min(last, active.value + 1);
  else if (event.key === 'ArrowUp') active.value = Math.max(0, active.value - 1);
  else if (event.key === 'Home') active.value = 0;
  else if (event.key === 'End') active.value = last;
  else if (event.key === 'Enter' || event.key === ' ') choose(props.options[active.value].value);
  else if (event.key === 'Escape') close(true);
  else if (event.key === 'Tab') close();
  else return;
  event.preventDefault();
}

function onOutside(event: MouseEvent) {
  if (open.value && !root.value?.contains(event.target as Node)) close();
}

onMounted(() => document.addEventListener('mousedown', onOutside));
onBeforeUnmount(() => document.removeEventListener('mousedown', onOutside));
</script>
