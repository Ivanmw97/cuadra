<template>
  <ul v-if="notices.length" class="flex flex-col gap-2.5" aria-label="Pagos por confirmar">
    <li v-for="item in notices" :key="item.expense.id" class="flex flex-col gap-3 rounded-xl border border-line p-3.5">
      <p class="flex items-start gap-2.5 text-sm">
        <HandCoins :size="18" class="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
        <span>
          <strong>{{ item.space.members[item.expense.paidBy]?.name ?? 'Alguien' }}</strong> dice que te ha pagado
          <strong class="tabular-nums">{{ formatMoney(item.expense.amountCents) }}</strong> en <strong>{{ item.space.name }}</strong>
          <span class="text-muted"> · {{ shortDate(item.expense.date) }}</span>
        </span>
      </p>
      <div class="flex justify-end gap-2">
        <AppButton variant="ghost" :loading="busy === item.expense.id" @click="reject(item)">Rechazar</AppButton>
        <AppButton :loading="busy === item.expense.id" @click="accept(item)">Añadir a mi cuenta</AppButton>
      </div>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { HandCoins } from '@lucide/vue';
import AppButton from '@/shared/ui/AppButton.vue';
import { useNotifications } from '../composables/useNotifications';
import { useSharedRecord } from '../../composables/useSharedRecord';
import { useToast } from '@/shared/composables/useToast';
import { shortDate } from '@/shared/lib/dates';
import { formatMoney } from '@/shared/lib/money';

const { payments: notices } = useNotifications();
const shared = useSharedRecord();
const toast = useToast();
const busy = ref('');

type Notice = (typeof notices.value)[number];

async function accept(item: Notice) {
  busy.value = item.expense.id;
  if (await shared.acceptPayment(item.space, item.expense)) toast.success('Pago añadido a tu cuenta');
  busy.value = '';
}

async function reject(item: Notice) {
  busy.value = item.expense.id;
  if (await shared.rejectPayment(item.space, item.expense)) toast.success('Pago rechazado');
  busy.value = '';
}
</script>
