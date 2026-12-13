<template>
  <PageHeader title="Gastos fijos" subtitle="Internet, suscripciones, alquiler… lo que se repite y se apunta solo.">
    <AppButton :icon="Plus" @click="openNew">Nuevo gasto fijo</AppButton>
  </PageHeader>

  <AppCard v-if="recurring.rules.length" class="grid gap-4 sm:grid-cols-3">
    <div class="flex flex-col"><span class="text-[13px] text-muted">Gastos fijos al mes</span><span class="font-display text-2xl font-bold tabular-nums text-neg">{{ formatMoney(monthlyExpense) }}</span></div>
    <div class="flex flex-col"><span class="text-[13px] text-muted">Ingresos fijos al mes</span><span class="font-display text-2xl font-bold tabular-nums text-accent">{{ formatMoney(monthlyIncome) }}</span></div>
    <div class="flex flex-col"><span class="text-[13px] text-muted">Próximo cobro</span><span class="font-display text-2xl font-bold tabular-nums">{{ nextCharge }}</span></div>
  </AppCard>

  <AppCard v-if="recurring.rules.length" :padded="false">
    <ul class="flex flex-col divide-y divide-line">
      <li v-for="rule in sorted" :key="rule.id" :class="['flex flex-wrap items-center gap-3 px-5 py-3 text-sm sm:px-6', rule.active ? '' : 'opacity-60']">
        <IconBadge :icon="rule.icon ?? iconIdFor(categories.byId(rule.categoryId))" :color="categories.byId(rule.categoryId)?.color ?? 4" />
        <span class="flex min-w-40 flex-1 flex-col">
          <span class="truncate font-medium">{{ rule.description }}</span>
          <span class="truncate text-xs text-muted">
            {{ frequencyLabel[rule.frequency] }} · {{ rule.active ? `próximo ${shortDate(rule.nextDate)}` : 'en pausa' }}<template v-if="rule.cardId"> · con {{ cardName(rule.cardId) }}</template>
          </span>
        </span>
        <span :class="['tabular-nums font-semibold', rule.type === 'income' ? 'text-accent' : '']">{{ rule.type === 'income' ? '+' : '−' }}{{ formatMoney(rule.amountCents) }}</span>
        <AppButton variant="ghost" :icon="Pencil" @click="edit(rule)">Editar</AppButton>
      </li>
    </ul>
  </AppCard>

  <AppCard v-else>
    <EmptyState :icon="Repeat" title="Aún no tienes gastos fijos" text="Añade lo que pagas cada mes, como el internet, el alquiler o las suscripciones, y se apuntará solo cuando llegue su fecha.">
      <AppButton :icon="Plus" @click="openNew">Añadir el primero</AppButton>
    </EmptyState>
  </AppCard>

  <AppModal v-model="formOpen" :title="editing ? 'Editar gasto fijo' : 'Nuevo gasto fijo'">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <div v-if="!editing" class="flex flex-wrap gap-2" role="group" aria-label="Ideas">
        <button v-for="idea in ideas" :key="idea.label" type="button" class="min-h-10 rounded-full border border-line px-3.5 text-[13px] font-medium text-muted transition hover:border-muted" @click="useIdea(idea)">
          {{ idea.label }}
        </button>
      </div>
      <AppField v-model="description" label="Descripción" placeholder="Ej. Internet" :error="errors.description" />
      <div class="grid gap-4 sm:grid-cols-2">
        <AppField v-model="amount" label="Importe (€)" inputmode="decimal" placeholder="0,00" :error="errors.amount" />
        <AppSelect v-model="type" label="Tipo" :options="[{ value: 'expense', label: 'Gasto' }, { value: 'income', label: 'Ingreso' }]" />
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <AppSelect v-model="categoryId" label="Categoría" :options="categoryOptions" />
        <AppSelect v-model="frequency" label="Se repite" :options="[{ value: 'weekly', label: 'Cada semana' }, { value: 'monthly', label: 'Cada mes' }, { value: 'yearly', label: 'Cada año' }]" />
      </div>
      <IconPicker v-model="icon" />
      <AppField v-model="date" :label="editing ? 'Próximo cobro' : 'Primer cobro'" type="date" :error="errors.date" />
      <AppSelect v-if="type === 'expense' && cards.length" v-model="payWith" label="Pagar con" :options="payOptions" />
      <AppSelect v-if="showAccount" v-model="accountId" :label="type === 'income' ? 'Ingresar en' : 'Pagar desde'" :options="accountOptions" />
      <p v-if="!editing" class="-mt-1 text-xs text-muted">Si la fecha ya pasó, se apuntan los cobros que tocaban hasta hoy.</p>
      <div class="flex flex-wrap items-center justify-end gap-2.5">
        <AppButton v-if="editing" variant="danger" :icon="Trash2" class="mr-auto" @click="remove">{{ confirmingDelete ? 'Confirmar borrado' : 'Borrar' }}</AppButton>
        <AppButton v-if="editing" variant="ghost" @click="togglePause">{{ editing.active ? 'Pausar' : 'Reanudar' }}</AppButton>
        <AppButton variant="ghost" @click="formOpen = false">Cancelar</AppButton>
        <AppButton type="submit" :loading="saving">Guardar</AppButton>
      </div>
    </form>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { Pencil, Plus, Repeat, Trash2 } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppCard from '../components/ui/AppCard.vue';
import AppField from '../components/ui/AppField.vue';
import AppModal from '../components/ui/AppModal.vue';
import AppSelect from '../components/ui/AppSelect.vue';
import IconBadge from '../components/ui/IconBadge.vue';
import IconPicker from '../components/ui/IconPicker.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import { useCategoryStore } from '../store/categories';
import { useDebtStore } from '../store/debts';
import { useRecurringStore } from '../store/recurring';
import { useAccountChoice } from '../composables/useAccountChoice';
import { ACCOUNT, usePayWith } from '../composables/usePayWith';
import { withoutId } from '../lib/objects';
import { useToast } from '../composables/useToast';
import { iconIdFor } from '../lib/icons';
import { shortDate, today } from '../lib/dates';
import { formatMoney, parseMoney } from '../lib/money';
import { monthlyEquivalent } from '../lib/recurring';
import type { Frequency, RecurringRule } from '../types/Recurring';
import type { TransactionType } from '../types/Transaction';

const recurring = useRecurringStore();
const categories = useCategoryStore();
const debts = useDebtStore();
const toast = useToast();
const { cards, options: payOptions, cardIdOf } = usePayWith();

const frequencyLabel: Record<Frequency, string> = { weekly: 'Cada semana', monthly: 'Cada mes', yearly: 'Cada año' };
const ideas = [
  { label: 'Internet', category: 'Vivienda', icon: 'internet' },
  { label: 'Alquiler', category: 'Vivienda', icon: 'casa' },
  { label: 'Luz', category: 'Vivienda', icon: 'luz' },
  { label: 'Agua', category: 'Vivienda', icon: 'agua' },
  { label: 'Móvil', category: 'Suscripciones', icon: 'movil' },
  { label: 'Netflix', category: 'Suscripciones', icon: 'tele' },
  { label: 'Spotify', category: 'Suscripciones', icon: 'cine' },
  { label: 'Gimnasio', category: 'Salud', icon: 'gimnasio' },
  { label: 'Seguro', category: 'Vivienda', icon: 'seguro' }
];

const cardName = (id: string) => debts.debts.find(d => d.id === id)?.name ?? 'tarjeta';
const sorted = computed(() => [...recurring.rules].sort((a, b) => Number(b.active) - Number(a.active) || a.nextDate.localeCompare(b.nextDate)));
const active = computed(() => recurring.rules.filter(r => r.active));
const monthlyExpense = computed(() => active.value.filter(r => r.type === 'expense').reduce((sum, r) => sum + monthlyEquivalent(r), 0));
const monthlyIncome = computed(() => active.value.filter(r => r.type === 'income').reduce((sum, r) => sum + monthlyEquivalent(r), 0));
const nextCharge = computed(() => {
  const next = [...active.value].sort((a, b) => a.nextDate.localeCompare(b.nextDate))[0];
  return next ? `${shortDate(next.nextDate)} · ${formatMoney(next.amountCents)}` : '—';
});

const formOpen = ref(false);
const editing = ref<RecurringRule | null>(null);
const confirmingDelete = ref(false);
const saving = ref(false);
const description = ref('');
const amount = ref('');
const type = ref<TransactionType>('expense');
const categoryId = ref('');
const icon = ref('recibo');
const frequency = ref<Frequency>('monthly');
const date = ref(today());
const payWith = ref(ACCOUNT);
const { accountId, options: accountOptions, visible: accountsVisible, reset: resetAccount, payload: accountPayload } = useAccountChoice();
const showAccount = computed(() => accountsVisible.value && (type.value === 'income' || payWith.value === ACCOUNT));
const errors = reactive({ description: '', amount: '', date: '' });

const categoryOptions = computed(() => categories.ofType(type.value).map(c => ({ value: c.id, label: c.name })));
watch(categoryOptions, options => {
  if (!options.some(o => o.value === categoryId.value)) categoryId.value = options[0]?.value ?? '';
});

function openNew() {
  editing.value = null;
  description.value = amount.value = '';
  icon.value = 'recibo';
  type.value = 'expense';
  frequency.value = 'monthly';
  date.value = today();
  payWith.value = ACCOUNT;
  resetAccount();
  categoryId.value = categoryOptions.value[0]?.value ?? '';
  Object.assign(errors, { description: '', amount: '', date: '' });
  confirmingDelete.value = false;
  formOpen.value = true;
}

function edit(rule: RecurringRule) {
  editing.value = rule;
  icon.value = rule.icon ?? iconIdFor(categories.byId(rule.categoryId));
  description.value = rule.description;
  amount.value = (rule.amountCents / 100).toFixed(2).replace('.', ',');
  type.value = rule.type;
  categoryId.value = rule.categoryId;
  frequency.value = rule.frequency;
  date.value = rule.nextDate;
  payWith.value = rule.cardId ?? ACCOUNT;
  resetAccount(rule.accountId);
  Object.assign(errors, { description: '', amount: '', date: '' });
  confirmingDelete.value = false;
  formOpen.value = true;
}

function useIdea(idea: { label: string; category: string; icon: string }) {
  description.value = idea.label;
  icon.value = idea.icon;
  const match = categories.ofType('expense').find(c => c.name.toLowerCase() === idea.category.toLowerCase());
  if (match) categoryId.value = match.id;
}

async function submit() {
  const cents = parseMoney(amount.value);
  errors.description = description.value.trim() ? '' : 'Añade una descripción.';
  errors.amount = cents && cents > 0 ? '' : 'Escribe un importe mayor que 0.';
  errors.date = date.value ? '' : 'Elige una fecha.';
  if (errors.description || errors.amount || errors.date || !cents) return;

  const data = {
    type: type.value,
    description: description.value.trim(),
    categoryId: categoryId.value,
    amountCents: cents,
    frequency: frequency.value,
    nextDate: date.value,
    active: editing.value?.active ?? true,
    icon: icon.value,
    ...(type.value === 'expense' ? cardIdOf(payWith.value) : {}),
    ...(showAccount.value ? accountPayload() : {})
  };

  saving.value = true;
  let ok: boolean;
  if (editing.value) {
    // setDoc reemplaza el documento: sin cardId en `data`, la tarjeta anterior se quita.
    const merged: RecurringRule = { ...editing.value, ...data };
    if (!('cardId' in data)) delete merged.cardId;
    if (!('accountId' in data)) delete merged.accountId;
    ok = await recurring.update(merged);
  } else {
    ok = !!(await recurring.add(data));
  }
  saving.value = false;
  if (!ok) return;

  toast.success('Gasto fijo guardado');
  formOpen.value = false;
  // Si la primera fecha ya pasó, se apuntan ya los cobros que tocaban.
  await recurring.applyDue();
}

async function togglePause() {
  if (!editing.value) return;
  if (await recurring.update({ ...editing.value, active: !editing.value.active })) formOpen.value = false;
}

async function remove() {
  if (!editing.value) return;
  if (!confirmingDelete.value) {
    confirmingDelete.value = true;
    return;
  }
  const rule = withoutId(editing.value);
  if (await recurring.remove(editing.value.id)) {
    toast.success('Gasto fijo borrado', { label: 'Deshacer', run: () => void recurring.add(rule) });
    formOpen.value = false;
  }
}
</script>
