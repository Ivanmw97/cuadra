<template>
  <AppCard class="flex flex-col gap-4 lg:gap-2 lg:p-3.5!">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="font-display text-base font-semibold">Añadir rápido</h2>
      <Segmented v-model="type" label="Tipo de movimiento" :options="[{ value: 'expense', label: 'Gasto' }, { value: 'income', label: 'Ingreso' }]" />
    </div>

    <div class="flex flex-col gap-4 lg:grid lg:shrink-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start lg:gap-2">
      <div class="flex flex-col gap-1.5">
        <label for="quick-amount" class="text-[13px] font-medium text-muted lg:sr-only">Importe</label>
        <input
          id="quick-amount"
          v-model="amount"
          inputmode="decimal"
          placeholder="0,00"
          :aria-invalid="amountError ? true : undefined"
          :class="['min-h-14 w-full rounded-xl border bg-bg px-4 font-display text-[26px] font-bold tabular-nums text-ink placeholder:text-muted/50 lg:min-h-11 lg:text-xl', amountError ? 'border-neg' : 'border-line']"
        />
        <p v-if="amountError" class="text-xs text-neg">{{ amountError }}</p>
      </div>
      <AppField v-model="description" label="Descripción" placeholder="Café con Marta" :hide-label="compact" />
    </div>

    <div class="flex flex-wrap gap-2 lg:shrink-0 lg:flex-nowrap lg:overflow-x-auto" role="group" aria-label="Categoría">
      <button
        v-for="category in categoryChoices"
        :key="category.id"
        type="button"
        :aria-pressed="categoryId === category.id"
        :class="[
          'min-h-10 shrink-0 rounded-full border px-3.5 text-[13px] font-medium transition lg:min-h-9',
          categoryId === category.id ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:border-muted'
        ]"
        @click="categoryId = category.id"
      >
        {{ category.name }}
      </button>
    </div>

    <PaymentFromMember v-if="type === 'income' && spaces.spaces.length" v-model:space="paySpace" v-model:person="payPerson" />
    <div v-if="hasChoices" class="flex flex-col gap-4 lg:grid lg:shrink-0 lg:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] lg:gap-2">
      <AppSelect v-if="type === 'expense' && cards.length" v-model="payWith" label="Pagar con" :hide-label="compact" :options="payOptions" />
      <AppSelect v-if="showAccount" v-model="accountId" :label="type === 'income' ? 'Ingresar en' : 'Pagar desde'" :hide-label="compact" :options="accountOptions" />
      <AppSelect v-if="type === 'expense' && spaces.spaces.length" v-model="shareWith" label="Compartir con un espacio" :hide-label="compact" :options="shareOptions" />
    </div>
    <p v-if="shareWith && type === 'expense'" class="-mt-2 text-xs text-muted">Se apunta entero en lo que elijas y se reparte a partes iguales en el espacio.</p>

    <AppButton class="lg:shrink-0" block :icon="Check" :loading="saving" @click="save">{{ type === 'expense' ? 'Guardar gasto' : 'Guardar ingreso' }}</AppButton>
  </AppCard>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Check } from '@lucide/vue';
import AppButton from './ui/AppButton.vue';
import AppCard from './ui/AppCard.vue';
import AppField from './ui/AppField.vue';
import AppSelect from './ui/AppSelect.vue';
import PaymentFromMember from './PaymentFromMember.vue';
import Segmented from './ui/Segmented.vue';
import { ACCOUNT, usePayWith } from '../composables/usePayWith';
import { useAccountChoice } from '../composables/useAccountChoice';
import { useCategoryStore } from '../store/categories';
import { useSharedRecord } from '../composables/useSharedRecord';
import { useSpaceStore } from '../store/spaces';
import { useCompact } from '../composables/useCompact';
import { useTransactionStore } from '../store/transactions';
import { useUserStore } from '../store/user';
import { useToast } from '../composables/useToast';
import { today } from '../lib/dates';
import { parseMoney } from '../lib/money';
import type { TransactionType } from '../types/Transaction';

const categories = useCategoryStore();
const transactions = useTransactionStore();
const toast = useToast();

const { cards, options: payOptions, cardIdOf } = usePayWith();
const payWith = ref(ACCOUNT);
const { accountId, options: accountOptions, visible: accountsVisible, remember: rememberAccount, payload: accountPayload } = useAccountChoice();
const showAccount = computed(() => accountsVisible.value && (type.value === 'income' || payWith.value === ACCOUNT));
const type = ref<TransactionType>('expense');
const spaces = useSpaceStore();
const userStore = useUserStore();
const shared = useSharedRecord();
const shareWith = ref('');
const paySpace = ref('');
const payPerson = ref('');
const shareOptions = computed(() => [{ value: '', label: 'Ninguno, solo mío' }, ...spaces.spaces.map(s => ({ value: s.id, label: s.name }))]);
const amount = ref('');
const description = ref('');
const categoryId = ref('');
const amountError = ref('');
const saving = ref(false);

const compact = useCompact();
const hasChoices = computed(() => (type.value === 'expense' && (cards.value.length > 0 || spaces.spaces.length > 0)) || showAccount.value);

const categoryChoices = computed(() => categories.ofType(type.value).slice(0, 6));

watch(categoryChoices, choices => {
  if (!choices.some(c => c.id === categoryId.value)) categoryId.value = choices[0]?.id ?? '';
}, { immediate: true });

async function save() {
  const cents = parseMoney(amount.value);
  amountError.value = cents && cents > 0 ? '' : 'Escribe un importe mayor que 0.';
  if (amountError.value || !cents) return;

  const payment = type.value === 'income' && paySpace.value && payPerson.value ? spaces.byId(paySpace.value) : undefined;
  if (payment && userStore.user) {
    saving.value = true;
    const added = await shared.addIncomingPayment(payment, userStore.user.id, payPerson.value, cents, today());
    saving.value = false;
    if (added) {
      toast.success('Pago añadido');
      amount.value = '';
      paySpace.value = payPerson.value = '';
    }
    return;
  }

  saving.value = true;
  const data = {
    type: type.value,
    description: description.value.trim() || categories.byId(categoryId.value)?.name || 'Movimiento',
    categoryId: categoryId.value,
    amountCents: cents,
    date: today(),
    ...(type.value === 'expense' ? cardIdOf(payWith.value) : {}),
    ...(showAccount.value ? accountPayload() : {})
  };
  const space = type.value === 'expense' ? spaces.spaces.find(s => s.id === shareWith.value) : undefined;
  const created = space && userStore.user ? await shared.addShared(space, userStore.user.id, data) : await transactions.add(data);
  saving.value = false;

  if (created) {
    if (showAccount.value) rememberAccount();
    toast.success(type.value === 'expense' ? 'Gasto guardado' : 'Ingreso guardado');
    amount.value = '';
    description.value = '';
    shareWith.value = '';
  }
}
</script>
