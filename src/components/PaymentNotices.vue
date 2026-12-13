<template>
  <section v-if="notices.length && preferences.paymentNotices" class="flex flex-col gap-3" aria-label="Avisos de pagos" :style="{ order: 0 }">
    <AppCard v-for="item in notices" :key="item.expense.id" class="flex flex-wrap items-center gap-3 border-accent/30! bg-accent-soft!">
      <HandCoins :size="20" class="text-accent" aria-hidden="true" />
      <p class="min-w-56 flex-1 text-sm">
        <strong>{{ item.space.members[item.expense.paidBy]?.name ?? 'Alguien' }}</strong> dice que te ha pagado
        <strong class="tabular-nums">{{ formatMoney(item.expense.amountCents) }}</strong> en <strong>{{ item.space.name }}</strong>
        <span class="text-muted"> · {{ shortDate(item.expense.date) }}</span>
      </p>
      <AppButton variant="ghost" :loading="busy === item.expense.id" @click="reject(item)">Rechazar</AppButton>
      <AppButton :loading="busy === item.expense.id" @click="accept(item)">Añadir a mi cuenta</AppButton>
    </AppCard>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { HandCoins } from '@lucide/vue';
import AppButton from './ui/AppButton.vue';
import AppCard from './ui/AppCard.vue';
import { useSharedRecord } from '../composables/useSharedRecord';
import { useSpaceStore } from '../store/spaces';
import { useToast } from '../composables/useToast';
import { usePreferences } from '../composables/usePreferences';
import { shortDate } from '../lib/dates';
import { formatMoney } from '../lib/money';

const spaces = useSpaceStore();
const { preferences } = usePreferences();
const shared = useSharedRecord();
const toast = useToast();
const busy = ref('');

const notices = computed(() => spaces.incomingPayments);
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
