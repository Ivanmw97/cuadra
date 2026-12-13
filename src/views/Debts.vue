<template>
  <PageHeader title="Deudas" subtitle="Tarjetas de crédito, préstamos y lo que debes, en un solo sitio.">
    <AppButton :icon="Plus" @click="openNew">Nueva deuda</AppButton>
  </PageHeader>

  <AppCard v-if="debts.debts.length" class="grid gap-4 sm:grid-cols-3">
    <div class="flex flex-col"><span class="text-[13px] text-muted">Deuda financiada</span><span class="font-display text-2xl font-bold tabular-nums text-neg">{{ formatMoney(totalBalance) }}</span></div>
    <div class="flex flex-col"><span class="text-[13px] text-muted">Gastado en tarjetas sin cobrar</span><span class="font-display text-2xl font-bold tabular-nums">{{ formatMoney(totalUnsettled) }}</span></div>
    <div class="flex flex-col"><span class="text-[13px] text-muted">Próximo cargo</span><span class="font-display text-2xl font-bold tabular-nums">{{ nextCharge }}</span></div>
  </AppCard>

  <section v-if="debts.debts.length" class="grid gap-4 md:grid-cols-2">
    <AppCard v-for="debt in sorted" :key="debt.id" class="flex flex-col gap-4">
      <div class="flex items-center gap-3">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-neg-soft text-neg">
          <component :is="kindIcon[debt.kind]" :size="20" aria-hidden="true" />
        </span>
        <div class="min-w-0 flex-1">
          <h2 class="truncate font-semibold">{{ debt.name }}</h2>
          <p class="text-xs text-muted">{{ kindLabel[debt.kind] }}<template v-if="debt.aprPercent > 0"> · {{ formatRate(debt.aprPercent) }} % TAE</template></p>
        </div>
        <span class="font-display text-xl font-bold tabular-nums">{{ formatMoney(debt.balanceCents) }}</span>
      </div>

      <template v-if="debt.kind === 'card' && debt.limitCents > 0">
        <ProgressBar :percent="usage(debt)" :tone="usage(debt) > 90 ? 'bad' : usage(debt) > 70 ? 'warn' : 'good'" :label="`Uso de ${debt.name}`" />
        <p class="flex justify-between text-sm text-muted">
          <span>{{ Math.round(usage(debt)) }} % del límite usado</span>
          <span class="tabular-nums">Disponible {{ formatMoney(Math.max(debt.limitCents - used(debt), 0)) }}</span>
        </p>
      </template>

      <div v-if="debt.minPaymentCents > 0 || debt.dueDay > 0" class="flex flex-wrap gap-2">
        <Chip v-if="debt.minPaymentCents > 0" tone="neutral">Pago fijo {{ formatMoney(debt.minPaymentCents) }} al mes</Chip>
        <Chip v-if="debt.dueDay > 0" tone="warn">Se cobra el día {{ debt.dueDay }}</Chip>
      </div>

      <template v-if="debt.kind === 'card'">
        <div v-for="s in upcoming(debt)" :key="s.month" class="flex flex-col gap-2 rounded-xl bg-bg p-3.5 text-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="font-medium">Gastos de {{ monthLabel(s.month).toLowerCase() }}</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(s.spent) }}</span>
          </div>
          <dl class="flex flex-col gap-1 text-[13px] text-muted">
            <div v-if="s.fixed > 0" class="flex justify-between"><dt>Pago fijo de la deuda</dt><dd class="tabular-nums">{{ formatMoney(s.fixed) }}</dd></div>
            <div v-if="s.interest > 0" class="flex justify-between"><dt>Intereses del mes</dt><dd class="tabular-nums">{{ formatMoney(s.interest) }}</dd></div>
            <div class="flex justify-between"><dt>Gastos que pagas entero</dt><dd class="tabular-nums">{{ formatMoney(s.spent - s.financed) }}</dd></div>
            <div v-if="s.financed > 0" class="flex justify-between"><dt>Gastos que financias</dt><dd class="tabular-nums">{{ formatMoney(s.financed) }}</dd></div>
          </dl>
          <div class="flex items-center justify-between gap-2 border-t border-line pt-2">
            <span class="font-medium">Se cobra el {{ shortDate(s.chargeOn) }}</span>
            <span class="font-display text-lg font-bold tabular-nums">{{ formatMoney(s.toPay) }}</span>
          </div>
          <p class="text-xs text-muted">Tu deuda financiada pasará a {{ formatMoney(s.balanceAfter) }}.</p>
          <div v-if="s.spent > 0"><AppButton variant="secondary" @click="openFinance(debt, s)">{{ s.financed > 0 ? 'Cambiar financiación' : 'Financiar parte' }}</AppButton></div>
        </div>
        <p v-if="!upcoming(debt).length" class="text-sm text-muted">Los gastos que apuntes con esta tarjeta aparecerán aquí.</p>
      </template>
      <p v-else-if="nextPayment(debt)" class="rounded-xl bg-bg p-3.5 text-sm">
        Próximo pago el <span class="font-medium">{{ shortDate(nextPayment(debt)!.chargeOn) }}</span>: <span class="font-semibold tabular-nums">{{ formatMoney(nextPayment(debt)!.toPay) }}</span>
      </p>

      <ul v-if="history(debt.id).length" class="flex flex-col gap-1.5 border-t border-line pt-3 text-[13px]">
        <li v-for="item in history(debt.id)" :key="item.id" class="flex justify-between gap-3 text-muted">
          <span class="truncate">{{ shortDate(item.date) }} · {{ item.description }}</span>
          <span class="tabular-nums">{{ formatMoney(item.amountCents) }}</span>
        </li>
      </ul>

      <div class="flex justify-end gap-1">
        <AppButton variant="ghost" :icon="Pencil" @click="edit(debt)">Editar</AppButton>
        <AppButton variant="secondary" :icon="Banknote" :disabled="debt.balanceCents === 0" @click="openPayment(debt)">Registrar pago</AppButton>
      </div>
    </AppCard>
  </section>

  <AppCard v-else>
    <EmptyState :icon="CreditCard" title="Sin deudas registradas" text="Añade una tarjeta de crédito, un préstamo o una deuda con alguien para ver cuánto debes y cuándo vence cada pago.">
      <AppButton :icon="Plus" @click="openNew">Añadir deuda</AppButton>
    </EmptyState>
  </AppCard>

  <AppModal v-model="formOpen" :title="editing ? 'Editar deuda' : 'Nueva deuda'">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <AppSelect v-model="kind" label="Tipo" :options="kindOptions" />
      <AppField v-model="name" label="Nombre" placeholder="Ej. Visa del banco" :error="errors.name" />
      <AppField v-model="balance" :label="kind === 'card' ? 'Deuda ya financiada en la tarjeta (€)' : 'Importe pendiente (€)'" inputmode="decimal" placeholder="0,00" :error="errors.balance" />
      <AppField v-if="kind === 'card'" v-model="limit" label="Límite de la tarjeta (€)" inputmode="decimal" placeholder="Opcional" :error="errors.limit" />
      <div class="grid gap-4 sm:grid-cols-2">
        <AppField v-model="apr" label="TAE (%)" inputmode="decimal" placeholder="Opcional" :error="errors.apr" />
        <AppField v-model="minPayment" label="Pago fijo al mes (€)" inputmode="decimal" placeholder="Opcional" :error="errors.minPayment" />
      </div>
      <AppField v-model="dueDay" label="Día de cobro (1-31)" inputmode="numeric" placeholder="Opcional" :error="errors.dueDay" />
      <div class="flex flex-wrap items-center justify-end gap-2.5">
        <AppButton v-if="editing" variant="danger" :icon="Trash2" class="mr-auto" @click="remove">{{ confirmingDelete ? 'Confirmar borrado' : 'Borrar' }}</AppButton>
        <AppButton variant="ghost" @click="formOpen = false">Cancelar</AppButton>
        <AppButton type="submit">Guardar</AppButton>
      </div>
    </form>
  </AppModal>

  <AppModal v-model="financeOpen" :title="`Financiar gastos · ${financing?.debt.name ?? ''}`">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submitFinance">
      <p class="text-sm text-muted">
        Gastos de {{ financing ? monthLabel(financing.month).toLowerCase() : '' }}: {{ formatMoney(financing?.spent ?? 0) }}. Lo que financies no se cobra ese día: pasa a la deuda y lo vas pagando con el pago fijo de cada mes.
      </p>
      <AppField v-model="financeAmount" label="Importe a financiar (€)" inputmode="decimal" placeholder="0,00" :error="financeError" />
      <div class="flex gap-2">
        <AppButton variant="ghost" @click="financeAmount = ''">Nada</AppButton>
        <AppButton variant="ghost" @click="financeAmount = toInput(financing?.spent ?? 0)">Todo</AppButton>
      </div>
      <p v-if="financePreview" class="rounded-xl bg-bg p-3.5 text-sm">
        Se cobrarán <span class="font-semibold tabular-nums">{{ formatMoney(financePreview.toPay) }}</span> el {{ shortDate(financePreview.chargeOn) }} y tu deuda financiada será de <span class="font-semibold tabular-nums">{{ formatMoney(financePreview.balanceAfter) }}</span>.
      </p>
      <div class="flex justify-end gap-2.5">
        <AppButton variant="ghost" @click="financeOpen = false">Cancelar</AppButton>
        <AppButton type="submit">Guardar</AppButton>
      </div>
    </form>
  </AppModal>

  <AppModal v-model="paymentOpen" :title="`Registrar pago · ${paying?.name ?? ''}`">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submitPayment">
      <p class="text-sm text-muted">Pendiente: {{ formatMoney(paying?.balanceCents ?? 0) }}</p>
      <AppField v-model="payment" label="Importe pagado (€)" inputmode="decimal" placeholder="0,00" :error="paymentError" />
      <label class="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
        <input v-model="recordExpense" type="checkbox" class="mt-0.5 size-5 accent-accent" />
        <span>Registrarlo también como gasto en Movimientos<span class="block text-xs text-muted">Se descuenta de tu saldo del mes, en la categoría Deudas.</span></span>
      </label>
      <div class="flex justify-end gap-2.5">
        <AppButton variant="ghost" @click="paymentOpen = false">Cancelar</AppButton>
        <AppButton type="submit">Registrar</AppButton>
      </div>
    </form>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { Banknote, CreditCard, Landmark, Pencil, Plus, Trash2, UserRound } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppCard from '../components/ui/AppCard.vue';
import AppField from '../components/ui/AppField.vue';
import AppModal from '../components/ui/AppModal.vue';
import AppSelect from '../components/ui/AppSelect.vue';
import Chip from '../components/ui/Chip.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import ProgressBar from '../components/ui/ProgressBar.vue';
import { useCategoryStore } from '../store/categories';
import { useDebtStore } from '../store/debts';
import { useTransactionStore } from '../store/transactions';
import { useToast } from '../composables/useToast';
import { currentMonth, monthLabel, shiftMonth, today, shortDate } from '../lib/dates';
import { statementFor, statementsFor, type Statement } from '../lib/statements';
import { formatMoney, parseMoney } from '../lib/money';
import type { Debt, DebtKind } from '../types/Debt';

const debts = useDebtStore();
const transactions = useTransactionStore();
const categories = useCategoryStore();
const toast = useToast();

const kindLabel: Record<DebtKind, string> = { card: 'Tarjeta de crédito', loan: 'Préstamo', other: 'Otra deuda' };
const kindIcon = { card: CreditCard, loan: Landmark, other: UserRound };
const kindOptions = (Object.keys(kindLabel) as DebtKind[]).map(value => ({ value, label: kindLabel[value] }));

const formatRate = (value: number) => value.toLocaleString('es-ES', { maximumFractionDigits: 2 });
const upcoming = (debt: Debt): Statement[] => statementsFor(debt, transactions.transactions, today()).filter(s => !s.due);
const unsettled = (debt: Debt) => upcoming(debt).reduce((sum, s) => sum + s.spent, 0);
const used = (debt: Debt) => debt.balanceCents + unsettled(debt);
const usage = (debt: Debt) => Math.min((used(debt) / debt.limitCents) * 100, 100);
const nextPayment = (debt: Debt) => upcoming(debt).find(s => s.toPay > 0);

const history = (id: string) => transactions.transactions.filter(t => t.debtId === id || t.cardId === id).slice(0, 3);

const sorted = computed(() => [...debts.debts].sort((a, b) => b.balanceCents - a.balanceCents));
const totalBalance = computed(() => debts.debts.reduce((sum, d) => sum + d.balanceCents, 0));
const totalUnsettled = computed(() => debts.debts.filter(d => d.kind === 'card').reduce((sum, d) => sum + unsettled(d), 0));

const nextCharge = computed(() => {
  const charges = debts.debts.flatMap(d => upcoming(d)).filter(s => s.toPay > 0).sort((a, b) => a.chargeOn.localeCompare(b.chargeOn));
  return charges.length ? `${shortDate(charges[0].chargeOn)} · ${formatMoney(charges[0].toPay)}` : '—';
});

const formOpen = ref(false);
const editing = ref<Debt | null>(null);
const confirmingDelete = ref(false);
const kind = ref<string>('card');
const name = ref('');
const balance = ref('');
const limit = ref('');
const apr = ref('');
const minPayment = ref('');
const dueDay = ref('');
const errors = reactive({ name: '', balance: '', limit: '', apr: '', minPayment: '', dueDay: '' });

const toInput = (cents: number) => (cents > 0 ? (cents / 100).toFixed(2).replace('.', ',') : '');

function resetErrors() {
  Object.assign(errors, { name: '', balance: '', limit: '', apr: '', minPayment: '', dueDay: '' });
}

function openNew() {
  editing.value = null;
  kind.value = 'card';
  name.value = balance.value = limit.value = apr.value = minPayment.value = dueDay.value = '';
  resetErrors();
  confirmingDelete.value = false;
  formOpen.value = true;
}

function edit(debt: Debt) {
  editing.value = debt;
  kind.value = debt.kind;
  name.value = debt.name;
  balance.value = toInput(debt.balanceCents);
  limit.value = toInput(debt.limitCents);
  apr.value = debt.aprPercent > 0 ? String(debt.aprPercent).replace('.', ',') : '';
  minPayment.value = toInput(debt.minPaymentCents);
  dueDay.value = debt.dueDay > 0 ? String(debt.dueDay) : '';
  resetErrors();
  confirmingDelete.value = false;
  formOpen.value = true;
}

// Los campos opcionales vacíos valen 0; null solo indica que el texto no es un número válido.
function optionalMoney(text: string): number | null {
  return text.trim() ? parseMoney(text) : 0;
}

async function submit() {
  resetErrors();
  const balanceCents = parseMoney(balance.value);
  const limitCents = kind.value === 'card' ? optionalMoney(limit.value) : 0;
  const minCents = optionalMoney(minPayment.value);
  const aprValue = apr.value.trim() ? Number(apr.value.replace(',', '.')) : 0;
  const day = dueDay.value.trim() ? Number(dueDay.value) : 0;

  if (!name.value.trim()) errors.name = 'Ponle un nombre.';
  if (balanceCents === null) errors.balance = 'Escribe un importe válido.';
  if (limitCents === null) errors.limit = 'Escribe un importe válido.';
  if (minCents === null) errors.minPayment = 'Escribe un importe válido.';
  if (!Number.isFinite(aprValue) || aprValue < 0 || aprValue > 100) errors.apr = 'Entre 0 y 100.';
  if (!Number.isInteger(day) || day < 0 || day > 31) errors.dueDay = 'Un día entre 1 y 31.';
  if (Object.values(errors).some(Boolean) || balanceCents === null || limitCents === null || minCents === null) return;

  const data = { name: name.value.trim(), kind: kind.value as DebtKind, balanceCents, limitCents, aprPercent: aprValue, minPaymentCents: minCents, dueDay: day };
  // Una deuda nueva empieza a cobrarse desde este mes, sin reclamar meses anteriores.
  const ok = editing.value
    ? await debts.update({ ...editing.value, ...data })
    : !!(await debts.add({ ...data, closedThrough: shiftMonth(currentMonth(), -1) }));
  if (ok) {
    toast.success('Deuda guardada');
    formOpen.value = false;
  }
}

async function remove() {
  if (!editing.value) return;
  if (!confirmingDelete.value) {
    confirmingDelete.value = true;
    return;
  }
  if (await debts.remove(editing.value.id)) {
    toast.success('Deuda borrada');
    formOpen.value = false;
  }
}

const financeOpen = ref(false);
const financing = ref<{ debt: Debt; month: string; spent: number } | null>(null);
const financeAmount = ref('');
const financeError = ref('');

function openFinance(debt: Debt, statement: Statement) {
  financing.value = { debt, month: statement.month, spent: statement.spent };
  financeAmount.value = toInput(statement.financed);
  financeError.value = '';
  financeOpen.value = true;
}

const financePreview = computed(() => {
  if (!financing.value) return null;
  const cents = financeAmount.value.trim() ? parseMoney(financeAmount.value) : 0;
  if (cents === null || cents < 0 || cents > financing.value.spent) return null;
  const { debt, month, spent } = financing.value;
  const base = statementsFor({ ...debt, financed: { ...debt.financed, [month]: cents } }, transactions.transactions, today());
  return base.find(s => s.month === month) ?? statementFor(debt, month, spent, today());
});

async function submitFinance() {
  if (!financing.value) return;
  const cents = financeAmount.value.trim() ? parseMoney(financeAmount.value) : 0;
  if (cents === null || cents < 0) {
    financeError.value = 'Escribe un importe válido.';
    return;
  }
  if (cents > financing.value.spent) {
    financeError.value = 'No puedes financiar más de lo gastado.';
    return;
  }
  const { debt, month } = financing.value;
  const financed = { ...debt.financed };
  if (cents > 0) financed[month] = cents;
  else delete financed[month];
  if (await debts.update({ ...debt, financed })) {
    toast.success('Financiación guardada');
    financeOpen.value = false;
  }
}

const paymentOpen = ref(false);
const paying = ref<Debt | null>(null);
const payment = ref('');
const paymentError = ref('');
const recordExpense = ref(true);

function openPayment(debt: Debt) {
  paying.value = debt;
  payment.value = '';
  paymentError.value = '';
  recordExpense.value = true;
  paymentOpen.value = true;
}

async function submitPayment() {
  const cents = parseMoney(payment.value);
  if (!paying.value || !cents || cents <= 0) {
    paymentError.value = 'Escribe un importe mayor que 0.';
    return;
  }
  if (cents > paying.value.balanceCents) {
    paymentError.value = 'Es más de lo que debes.';
    return;
  }
  const debt = paying.value;
  if (!(await debts.update({ ...debt, balanceCents: debt.balanceCents - cents }))) return;

  if (recordExpense.value) {
    const category = await categories.ensure('Deudas', 'expense', 3);
    if (category) await transactions.add({ type: 'expense', description: `Pago de ${debt.name}`, categoryId: category.id, amountCents: cents, date: today(), debtId: debt.id });
  }
  toast.success('Pago registrado');
  paymentOpen.value = false;
}

</script>
