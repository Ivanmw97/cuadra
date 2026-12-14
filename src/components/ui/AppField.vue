<template>
  <div class="flex flex-col gap-1.5">
    <label :for="id" :class="['text-[13px] font-medium text-ink', hideLabel ? 'sr-only' : '']">{{ label }}</label>
    <div class="relative">
      <component
        :is="icon"
        v-if="icon"
        :size="16"
        class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      <input
        :id="id"
        v-model="model"
        :type="type"
        :placeholder="placeholder"
        :autocomplete="autocomplete"
        :required="required"
        :disabled="disabled"
        :inputmode="inputmode"
        :aria-invalid="error ? true : undefined"
        :aria-describedby="error || hint ? `${id}-help` : undefined"
        :class="[
          'min-h-11.5 w-full rounded-xl border bg-bg px-3.5 text-[15px] text-ink placeholder:text-muted/70',
          icon ? 'pl-10' : '',
          $slots.suffix ? 'pr-11' : '',
          error ? 'border-neg' : 'border-line'
        ]"
      />
      <div v-if="$slots.suffix" class="absolute right-1 top-1/2 -translate-y-1/2">
        <slot name="suffix" />
      </div>
    </div>
    <p v-if="error" :id="`${id}-help`" class="text-xs text-neg">{{ error }}</p>
    <p v-else-if="hint" :id="`${id}-help`" class="text-xs text-muted">{{ hint }}</p>
  </div>
</template>

<script setup lang="ts">
import { useId, type Component } from 'vue';

const model = defineModel<string>({ default: '' });

withDefaults(defineProps<{
  label: string;
  hideLabel?: boolean;
  type?: string;
  placeholder?: string;
  icon?: Component;
  error?: string;
  hint?: string;
  autocomplete?: string;
  required?: boolean;
  disabled?: boolean;
  inputmode?: 'text' | 'decimal' | 'email' | 'numeric' | 'search';
}>(), { type: 'text' });

const id = useId();
</script>
