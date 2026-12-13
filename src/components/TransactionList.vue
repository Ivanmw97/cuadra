<template>
  <ul class="flex flex-col divide-y divide-line">
    <li v-for="item in items" :key="item.id">
      <button type="button" class="flex min-h-14 w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-hover sm:px-6" @click="$emit('edit', item)">
        <IconBadge :icon="iconIdFor(categories.byId(item.categoryId))" :color="categories.byId(item.categoryId)?.color ?? 4" />
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="truncate text-sm font-medium">{{ item.description }}</span>
          <span class="truncate text-xs text-muted">{{ categories.byId(item.categoryId)?.name ?? 'Sin categoría' }} · {{ shortDate(item.date) }}<template v-if="item.cardId"> · con {{ debts.debts.find(d => d.id === item.cardId)?.name ?? 'tarjeta' }}</template><template v-if="item.spaceId"> · {{ spaces.byId(item.spaceId)?.name ?? 'espacio' }}</template></span>
        </span>
        <span :class="['text-sm font-semibold tabular-nums', item.type === 'income' ? 'text-accent' : 'text-ink']">
          {{ item.type === 'income' ? '+' : '−' }}{{ formatMoney(item.amountCents) }}
        </span>
      </button>
    </li>
  </ul>
</template>

<script setup lang="ts">
import IconBadge from './ui/IconBadge.vue';
import { useCategoryStore } from '../store/categories';
import { useDebtStore } from '../store/debts';
import { useSpaceStore } from '../store/spaces';
import { iconIdFor } from '../lib/icons';
import { shortDate } from '../lib/dates';
import { formatMoney } from '../lib/money';
import type { Transaction } from '../types/Transaction';

defineProps<{ items: Transaction[] }>();
defineEmits<{ (e: 'edit', item: Transaction): void }>();

const categories = useCategoryStore();
const debts = useDebtStore();
const spaces = useSpaceStore();
</script>
