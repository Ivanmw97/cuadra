<template>
  <component
    :is="to ? RouterLink : 'button'"
    :to="to"
    :type="to ? undefined : type"
    :disabled="!to && (disabled || loading)"
    :class="classes"
  >
    <LoaderCircle v-if="loading" class="animate-spin" :size="16" aria-hidden="true" />
    <component :is="icon" v-else-if="icon" :size="16" aria-hidden="true" />
    <slot />
  </component>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue';
import { RouterLink } from 'vue-router';
import { LoaderCircle } from '@lucide/vue';

const props = withDefaults(defineProps<{
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  type?: 'button' | 'submit';
  to?: string;
  icon?: Component;
  loading?: boolean;
  disabled?: boolean;
  block?: boolean;
}>(), { variant: 'primary', type: 'button' });

const variants = {
  primary: 'bg-accent text-on-accent border-accent hover:opacity-90',
  secondary: 'bg-surface text-ink border-line hover:bg-hover',
  ghost: 'bg-transparent text-muted border-transparent hover:bg-hover hover:text-ink',
  danger: 'bg-surface text-neg border-neg hover:bg-neg-soft'
};

const classes = computed(() => [
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition',
  'disabled:cursor-not-allowed disabled:opacity-50',
  variants[props.variant],
  props.block ? 'w-full' : ''
]);
</script>
