<template>
  <router-link
    :to="to"
    :class="[
      'nav-item flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors',
      isActive ? 'bg-accent-soft font-semibold text-accent' : 'font-medium text-muted hover:bg-hover hover:text-ink'
    ]"
    @click="closeSidebar?.()"
  >
    <component :is="icon" :size="18" aria-hidden="true" />
    <span class="flex-1">{{ label }}</span>
    <span v-if="badge" class="flex size-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-on-accent" :aria-label="`${badge} avisos`">{{ badge }}</span>
  </router-link>
</template>

<script setup lang="ts">
import { computed, inject, type Component } from 'vue';
import { useRoute } from 'vue-router';

const props = defineProps<{
  to: string;
  icon: Component;
  label: string;
  badge?: number;
}>();

const route = useRoute();
const isActive = computed(() => route.path === props.to || route.path.startsWith(`${props.to}/`));

const closeSidebar = inject<(() => void) | undefined>('closeSidebar', undefined);
</script>
