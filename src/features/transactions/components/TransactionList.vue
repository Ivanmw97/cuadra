<template>
  <ul class="flex flex-col divide-y divide-line">
    <li v-for="item in items" :key="item.id">
      <button type="button" class="flex min-h-14 w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-hover sm:px-6" @click="$emit('edit', item)">
        <IconBadge :icon="iconIdFor(categories.byId(item.categoryId))" :color="categories.byId(item.categoryId)?.color ?? 4" />
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="flex items-center gap-2 max-sm:flex-wrap">
            <span class="truncate text-sm font-medium max-sm:whitespace-normal max-sm:break-words">{{ item.description }}</span>
            <Chip v-if="item.transferId" tone="neutral">Traspaso</Chip>
            <Chip v-if="item.spaceId" :tone="spaceTag(item).pending ? 'warn' : 'neutral'">{{ spaceTag(item).label }}</Chip>
          </span>
          <span class="truncate text-xs text-muted max-sm:whitespace-normal">{{ categories.byId(item.categoryId)?.name ?? 'Sin categoría' }} · {{ shortDate(item.date) }}<template v-if="item.cardId"> · con {{ debts.debts.find(d => d.id === item.cardId)?.name ?? 'tarjeta' }}</template><template v-else-if="accounts.active.length > 1"> · {{ accountName(item) }}</template></span>
        </span>
        <span :class="['shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums', item.type === 'income' ? 'text-accent' : 'text-ink']">
          {{ item.type === 'income' ? '+' : '−' }}{{ formatMoney(item.amountCents) }}
        </span>
      </button>
    </li>
  </ul>
</template>

<script setup lang="ts">
import Chip from '@/shared/ui/Chip.vue';
import IconBadge from '@/shared/ui/IconBadge.vue';
import { useAccountStore } from '@/features/accounts';
import { accountIdOf } from '@/shared/lib/accounts';
import { useCategoryStore } from '@/features/categories';
import { useDebtStore } from '@/features/debts';
import { useSpaceStore } from '@/features/spaces';
import { iconIdFor } from '@/shared/lib/icons';
import { shortDate } from '@/shared/lib/dates';
import { formatMoney } from '@/shared/lib/money';
import type { Transaction } from '@/shared/types/Transaction';

defineProps<{ items: Transaction[] }>();
defineEmits<{ (e: 'edit', item: Transaction): void }>();

const categories = useCategoryStore();
const debts = useDebtStore();
const spaces = useSpaceStore();
const accounts = useAccountStore();
const accountName = (item: Transaction) => accounts.byId(accountIdOf(item, accounts.accounts))?.name ?? 'Cuenta';

function spaceTag(item: Transaction) {
  const name = spaces.byId(item.spaceId ?? '')?.name ?? 'Espacio';
  const payment = (spaces.expenses[item.spaceId ?? ''] ?? []).find(e => e.id === item.spaceExpenseId)?.payment;
  if (item.type === 'income') return { label: `Pago recibido · ${name}`, pending: false };
  if (payment) return { label: payment.state === 'proposed' ? `Pago enviado, sin aceptar · ${name}` : `Pago enviado · ${name}`, pending: payment.state === 'proposed' };
  return { label: name, pending: false };
}
</script>
