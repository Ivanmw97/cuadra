<template>
  <PageHeader title="Deudas" subtitle="Tarjetas de crédito, préstamos y lo que debes, en un solo sitio." />

  <div v-if="debts.debts.length" class="grid gap-4 sm:grid-cols-2" role="tablist" aria-label="Tipo de deuda">
    <button
      v-for="group in groups"
      :key="group.key"
      type="button"
      role="tab"
      :aria-selected="tab === group.key"
      :class="['flex flex-col gap-0.5 rounded-2xl border bg-surface p-5 text-left transition-colors sm:p-6', tab === group.key ? 'border-accent bg-accent-soft' : 'border-line hover:bg-hover']"
      @click="tab = group.key"
    >
      <span class="text-[13px] text-muted">{{ group.tile }} · {{ group.items.length }}</span>
      <span class="font-display text-2xl font-bold tabular-nums">{{ formatMoney(group.balance) }}</span>
      <span class="text-xs text-muted">{{ group.next }}</span>
    </button>
  </div>

  <template v-if="debts.debts.length">
  <section class="flex flex-col gap-3">
    <div class="flex items-center justify-between gap-3">
      <h2 class="font-display text-lg font-bold">{{ current.title }}</h2>
      <AppButton variant="secondary" :icon="Plus" @click="openNew(current.key)">{{ current.add }}</AppButton>
    </div>
    <p v-if="!current.items.length" class="text-sm text-muted">{{ current.empty }}</p>
    <div :class="current.key === 'card' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3' : 'grid gap-4 md:grid-cols-2'">
    <template v-for="debt in current.items" :key="debt.id">
      <button v-if="debt.kind === 'card'" type="button" class="rounded-2xl text-left transition-transform hover:-translate-y-0.5" :aria-label="`Ver el detalle de ${debt.name}`" @click="detailId = debt.id">
        <CardArt :skin-id="debt.skin" compact class="aspect-[1.7/1]">
          <div class="flex items-start justify-between gap-3">
            <span class="min-w-0 truncate font-semibold">{{ debt.name }}</span>
            <CreditCard :size="20" aria-hidden="true" />
          </div>
          <div>
            <p class="text-xs opacity-70">Deuda financiada</p>
            <p class="font-display text-2xl font-bold tabular-nums">{{ formatMoney(debt.balanceCents) }}</p>
          </div>
          <div class="flex flex-col gap-1.5 text-xs">
            <template v-if="debt.limitCents > 0">
              <div class="h-1.5 overflow-hidden rounded-full bg-current/20"><div class="h-full rounded-full bg-current" :style="{ width: `${usage(debt)}%` }" /></div>
              <p class="flex justify-between gap-2 opacity-80"><span>Gastado este mes {{ formatMoney(upcoming(debt)[0]?.spent ?? 0) }}</span><span class="tabular-nums">Disponible {{ formatMoney(Math.max(debt.limitCents - used(debt), 0)) }}</span></p>
            </template>
            <p v-if="nextPayment(debt)" class="font-medium">Se cobra el {{ shortDate(nextPayment(debt)!.chargeOn) }} · {{ formatMoney(nextPayment(debt)!.toPay) }}</p>
          </div>
        </CardArt>
      </button>
      <button v-else type="button" class="rounded-2xl text-left transition-transform hover:-translate-y-0.5" :aria-label="`Ver el detalle de ${debt.name}`" @click="detailId = debt.id">
        <CardArt :skin-id="debt.skin ?? artByKey('loan', debt.id)" set="loan" compact class="min-h-32">
          <div class="flex items-center gap-3">
            <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-current/15">
              <component :is="debtIcon(debt)" :size="20" aria-hidden="true" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate font-semibold">{{ debt.name }}</p>
              <p class="truncate text-xs opacity-75">{{ debt.lender || kindLabel[debt.kind] }}</p>
            </div>
            <span class="font-display text-xl font-bold tabular-nums">{{ formatMoney(debt.balanceCents) }}</span>
          </div>
          <div class="flex flex-wrap justify-between gap-x-4 gap-y-0.5 text-xs">
            <span v-if="payoffInfo(debt)" class="opacity-80">{{ payoffInfo(debt)!.months }} {{ payoffInfo(debt)!.months === 1 ? 'pago' : 'pagos' }} hasta {{ payoffInfo(debt)!.end }}</span>
            <span v-if="nextPayment(debt)" class="font-medium">Próximo pago el {{ shortDate(nextPayment(debt)!.chargeOn) }} · {{ formatMoney(nextPayment(debt)!.toPay) }}</span>
          </div>
        </CardArt>
      </button>
    </template>
    </div>
  </section>
  </template>

  <AppCard v-else>
    <EmptyState :icon="CreditCard" title="Sin deudas registradas" text="Añade una tarjeta de crédito, un préstamo o una deuda con alguien para ver cuánto debes y cuándo vence cada pago.">
      <div class="flex flex-wrap justify-center gap-2.5">
        <AppButton :icon="Plus" @click="openNew('card')">Nueva tarjeta</AppButton>
        <AppButton variant="secondary" :icon="Plus" @click="openNew('other')">Nuevo préstamo</AppButton>
      </div>
    </EmptyState>
  </AppCard>

  <AppModal v-model="detailOpen" :title="detail?.name ?? ''">
    <div v-for="debt in detail ? [detail] : []" :key="debt.id" class="flex flex-col gap-4">
      <div class="flex items-center gap-3">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-neg-soft text-neg">
          <component :is="debtIcon(debt)" :size="20" aria-hidden="true" />
        </span>
        <div class="min-w-0 flex-1">
          <h2 class="truncate font-semibold">{{ debt.name }}</h2>
          <p class="text-xs text-muted">{{ kindLabel[debt.kind] }}<template v-if="debt.lender"> · {{ debt.lender }}</template><template v-if="debt.aprPercent > 0 && debt.kind !== 'card'"> · {{ formatRate(debt.aprPercent) }} % TAE</template></p>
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

      <div v-if="fixedMonthly(debt) > 0 || debt.dueDay > 0" class="flex flex-wrap gap-2">
        <Chip v-if="fixedMonthly(debt) > 0" tone="neutral">Pago fijo {{ formatMoney(fixedMonthly(debt)) }} al mes</Chip>
        <Chip v-if="debt.dueDay > 0" tone="warn">Se cobra el día {{ debt.dueDay }}</Chip>
      </div>

      <template v-if="debt.kind === 'card'">
        <ul v-if="activePlans(debt).length" class="flex flex-col gap-2 text-sm">
          <li v-for="plan in activePlans(debt)" :key="plan.id" class="flex flex-col gap-1.5 rounded-xl bg-bg p-3.5">
            <div class="flex items-center justify-between gap-2">
              <span class="min-w-0 truncate font-medium">{{ plan.name }}</span>
              <span class="shrink-0 tabular-nums text-muted">quedan {{ formatMoney(planRemaining(plan, closedMonth(debt))) }}</span>
            </div>
            <ProgressBar :percent="(planPaidCount(plan, closedMonth(debt)) / plan.months) * 100" :label="`Pagos de ${plan.name}`" />
            <p class="text-[13px] text-muted">{{ planPaidCount(plan, closedMonth(debt)) }} de {{ plan.months }} pagos · {{ plan.months === 1 ? '1 pago' : `${plan.months} pagos` }} de {{ formatMoney(planPayment(plan, plan.startMonth)) }}</p>
          </li>
        </ul>
        <div v-for="s in upcoming(debt)" :key="s.month" class="flex flex-col gap-2 rounded-xl bg-bg p-3.5 text-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="font-medium">Gastos de {{ monthLabel(s.month).toLowerCase() }}</span>
            <span class="font-semibold tabular-nums">{{ formatMoney(s.spent) }}</span>
          </div>
          <dl class="flex flex-col gap-1 text-[13px] text-muted">
            <div v-if="s.fixed > 0" class="flex justify-between"><dt>Cuotas de tus financiaciones</dt><dd class="tabular-nums">{{ formatMoney(s.fixed) }}</dd></div>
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
      <p v-else-if="payoffInfo(debt)" class="rounded-xl bg-bg p-3.5 text-sm">
        Te quedan <span class="font-semibold">{{ payoffInfo(debt)!.months }} {{ payoffInfo(debt)!.months === 1 ? 'pago' : 'pagos' }}</span>: terminas de pagar en <span class="font-semibold">{{ payoffInfo(debt)!.end }}</span><template v-if="payoffInfo(debt)!.interestCents > 0"> y los intereses sumarán {{ formatMoney(payoffInfo(debt)!.interestCents) }}</template>.
      </p>
      <p v-if="debt.kind !== 'card' && nextPayment(debt)" class="rounded-xl bg-bg p-3.5 text-sm">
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
    </div>
  </AppModal>

  <AppModal v-model="formOpen" :title="editing ? (kind === 'card' ? 'Editar tarjeta' : 'Editar deuda') : kind === 'card' ? 'Nueva tarjeta' : 'Nuevo préstamo'">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <AppSelect v-if="kind !== 'card'" v-model="kind" label="Tipo" :options="kindOptions" />
      <AppField v-model="name" label="Nombre" placeholder="Ej. Visa del banco, préstamo del coche" :error="errors.name" />
      <template v-if="kind === 'loan'">
        <AppSelect v-model="lenderChoice" label="¿De dónde viene?" :options="LENDER_OPTIONS" />
        <AppField v-if="lenderChoice === OTHER_LENDER" v-model="lenderOther" label="Entidad o persona" placeholder="Ej. Financiera del concesionario" />
      </template>
      <SkinPicker v-if="kind === 'card'" v-model="skin" label="Diseño de la tarjeta" />
      <SkinPicker v-else v-model="bannerSkin" set="loan" label="Banner" />
      <IconPicker v-if="kind !== 'card'" v-model="icon" />
      <AppField v-if="kind !== 'card'" v-model="balance" label="Importe pendiente (€)" inputmode="decimal" placeholder="0,00" :error="errors.balance" />
      <fieldset v-if="kind === 'loan' && !editing" class="flex flex-col gap-3 rounded-xl border border-line p-3.5">
        <label class="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
          <input v-model="receive" type="checkbox" class="size-5 accent-accent" />
          El dinero ha entrado en mi cuenta
        </label>
        <template v-if="receive">
          <div class="grid gap-3 sm:grid-cols-2">
            <AppField v-model="receivedAmount" label="Importe recibido (€)" inputmode="decimal" :placeholder="balance || '0,00'" :error="receivedError" />
            <AppField v-model="receivedDate" label="Fecha" type="date" />
          </div>
          <p class="text-xs text-muted">Sube el saldo de tu cuenta y queda en Movimientos, pero no cuenta como ingreso del mes. Déjalo sin marcar si el préstamo ya lo recibiste hace tiempo.</p>
        </template>
      </fieldset>
      <AppField v-else v-model="limit" label="Límite de la tarjeta (€)" inputmode="decimal" placeholder="Ej. 6000" :error="errors.limit" />
      <div v-if="kind !== 'card'" class="grid gap-4 sm:grid-cols-2">
        <AppField v-model="apr" label="TAE (%)" inputmode="decimal" placeholder="Opcional" :error="errors.apr" />
        <AppField v-model="minPayment" label="Pago fijo al mes (€)" inputmode="decimal" placeholder="Opcional" :error="errors.minPayment" />
      </div>

      <fieldset v-if="kind === 'card'" class="flex flex-col gap-3">
        <legend class="text-[13px] font-medium text-ink">¿Tienes algo financiado en esta tarjeta?</legend>
        <p class="text-xs text-muted">Añade cada financiación: el importe total, en cuántos pagos mensuales y cuántos llevas ya. Por ejemplo, 1.600 € a 3 pagos, o 4.000 € en 1 solo pago.</p>
        <div v-for="(row, index) in planRows" :key="index" class="flex flex-col gap-3 rounded-xl border border-line p-3.5">
          <AppField v-model="row.name" label="Concepto" placeholder="Ej. Compra de noviembre" />
          <div class="grid gap-3 sm:grid-cols-3">
            <AppField v-model="row.total" label="Importe total (€)" inputmode="decimal" placeholder="0,00" />
            <AppField v-model="row.months" label="Nº de pagos" inputmode="numeric" placeholder="3" />
            <AppField v-model="row.paid" label="Ya pagados" inputmode="numeric" placeholder="0" />
          </div>
          <p v-if="rowSummary(row)" class="text-[13px] text-muted">{{ rowSummary(row) }}</p>
          <p v-if="row.error" class="text-xs text-neg">{{ row.error }}</p>
          <div><AppButton variant="ghost" :icon="Trash2" @click="planRows.splice(index, 1)">Quitar</AppButton></div>
        </div>
        <div><AppButton variant="secondary" :icon="Plus" @click="addPlanRow">Añadir financiación</AppButton></div>
        <p v-if="planRows.length" class="rounded-xl bg-bg p-3 text-sm">
          Deuda financiada: <span class="font-semibold tabular-nums">{{ formatMoney(rowsBalance) }}</span> · cuota fija al mes: <span class="font-semibold tabular-nums">{{ formatMoney(rowsMonthly) }}</span>
        </p>
      </fieldset>
      <AppSelect v-if="accountsVisible" v-model="accountId" :label="kind === 'card' ? 'Cuenta de la que se cobra' : 'Cuenta del préstamo (cobros y dinero recibido)'" :options="accountOptions" />
      <AppField v-model="dueDay" :label="kind === 'card' ? 'Día del mes en que se cobra la tarjeta (1-31)' : 'Día de cobro (1-31)'" inputmode="numeric" placeholder="Opcional" :error="errors.dueDay" />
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
      <div class="grid gap-4 sm:grid-cols-2">
        <AppField v-model="financeAmount" label="Importe a financiar (€)" inputmode="decimal" placeholder="0,00" :error="financeError" />
        <AppField v-model="financeMonths" label="En cuántos pagos" inputmode="numeric" placeholder="3" :error="financeMonthsError" />
      </div>
      <div class="flex gap-2">
        <AppButton variant="ghost" @click="financeAmount = ''">Nada</AppButton>
        <AppButton variant="ghost" @click="financeAmount = toInput(financing?.spent ?? 0)">Todo</AppButton>
      </div>
      <p v-if="financePreview" class="rounded-xl bg-bg p-3.5 text-sm">
        Se cobrarán <span class="font-semibold tabular-nums">{{ formatMoney(financePreview.toPay) }}</span> el {{ shortDate(financePreview.chargeOn) }} y tu deuda financiada será de <span class="font-semibold tabular-nums">{{ formatMoney(financePreview.balanceAfter) }}</span>.
        <template v-if="financeInstallment"> Después pagarás {{ financeInstallment }}.</template>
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
import { computed, reactive, ref, watch } from 'vue';
import { Banknote, CreditCard, Landmark, Pencil, Plus, Trash2, UserRound } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppCard from '../components/ui/AppCard.vue';
import AppField from '../components/ui/AppField.vue';
import AppModal from '../components/ui/AppModal.vue';
import AppSelect from '../components/ui/AppSelect.vue';
import Chip from '../components/ui/Chip.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import CardArt from '../components/ui/CardArt.vue';
import IconPicker from '../components/ui/IconPicker.vue';
import SkinPicker from '../components/ui/SkinPicker.vue';
import ProgressBar from '../components/ui/ProgressBar.vue';
import { useCategoryStore } from '../store/categories';
import { useDebtStore } from '../store/debts';
import { useTransactionStore } from '../store/transactions';
import { useAccountChoice } from '../composables/useAccountChoice';
import { useToast } from '../composables/useToast';
import { currentMonth, monthLabel, shiftMonth, today, shortDate } from '../lib/dates';
import { payoff, planPaidCount, planPayment, planRemaining, plansBalance, statementFor, statementsFor, type Statement } from '../lib/statements';
import { formatMoney, parseMoney } from '../lib/money';
import { DEFAULT_SKIN } from '../lib/cardSkins';
import { ART_SETS, artByKey } from '../lib/artSets';
import { BANKS, LENDER_OPTIONS, OTHER_LENDER } from '../lib/banks';
import { iconComponent } from '../lib/icons';
import type { Debt, DebtKind, FinancingPlan } from '../types/Debt';

const debts = useDebtStore();
const transactions = useTransactionStore();
const categories = useCategoryStore();
const toast = useToast();
const { accountId, options: accountOptions, visible: accountsVisible, reset: resetAccount, payload: accountPayload } = useAccountChoice();

const kindLabel: Record<DebtKind, string> = { card: 'Tarjeta de crédito', loan: 'Préstamo', other: 'Otra deuda' };
const kindIcon = { card: CreditCard, loan: Landmark, other: UserRound };
const debtIcon = (debt: Debt) => (debt.icon ? iconComponent(debt.icon) : kindIcon[debt.kind]);
const kindOptions = (Object.keys(kindLabel) as DebtKind[]).filter(value => value !== 'card').map(value => ({ value, label: value === 'loan' ? 'Préstamo (coche, hipoteca…)' : kindLabel[value] }));

const formatRate = (value: number) => value.toLocaleString('es-ES', { maximumFractionDigits: 2 });
const upcoming = (debt: Debt): Statement[] => statementsFor(debt, transactions.transactions, today()).filter(s => !s.due);
const unsettled = (debt: Debt) => upcoming(debt).reduce((sum, s) => sum + s.spent, 0);
const used = (debt: Debt) => debt.balanceCents + unsettled(debt);
const usage = (debt: Debt) => Math.min((used(debt) / debt.limitCents) * 100, 100);
const closedMonth = (debt: Debt) => debt.closedThrough ?? shiftMonth(currentMonth(), -1);
const activePlans = (debt: Debt) => (debt.plans ?? []).filter(p => planRemaining(p, closedMonth(debt)) > 0 || p.startMonth > closedMonth(debt));
const fixedMonthly = (debt: Debt) => (debt.kind === 'card' ? upcoming(debt)[0]?.fixed ?? 0 : debt.minPaymentCents);
const payoffInfo = (debt: Debt) => {
  const result = debt.kind === 'card' ? null : payoff(debt.balanceCents, debt.aprPercent, debt.minPaymentCents);
  if (!result) return null;
  const end = monthLabel(shiftMonth(shiftMonth(closedMonth(debt), 1), result.months - 1)).toLowerCase();
  return { ...result, end };
};
// Si el pago de este mes ya se cobró, el siguiente es el del mes que viene.
const nextPayment = (debt: Debt) => {
  const pending = upcoming(debt).find(s => s.toPay > 0);
  if (pending || debt.kind === 'card') return pending;
  const next = statementFor(debt, shiftMonth(closedMonth(debt), 1), 0, today());
  return next.toPay > 0 ? next : undefined;
};

const history = (id: string) => transactions.transactions.filter(t => t.debtId === id || t.cardId === id).slice(0, 3);

const sorted = computed(() => [...debts.debts].sort((a, b) => b.balanceCents - a.balanceCents));
const nextCharge = (list: Debt[]) => {
  const charges = list.map(nextPayment).filter((s): s is Statement => !!s).sort((a, b) => a.chargeOn.localeCompare(b.chargeOn));
  return charges.length ? `Próximo ${list[0]?.kind === 'card' ? 'cargo' : 'pago'} el ${shortDate(charges[0].chargeOn)} · ${formatMoney(charges[0].toPay)}` : 'Sin cargos próximos';
};
const balanceOf = (list: Debt[]) => list.reduce((sum, d) => sum + d.balanceCents, 0);
const cards = computed(() => sorted.value.filter(d => d.kind === 'card'));
const loans = computed(() => sorted.value.filter(d => d.kind !== 'card'));
const groups = computed(() => [
  { key: 'card' as const, tile: 'Tarjetas', title: 'Tus tarjetas', add: 'Nueva tarjeta', empty: 'Aún no tienes ninguna tarjeta. Añádela para ver su límite, sus cargos y tus financiaciones.', items: cards.value, balance: balanceOf(cards.value), next: nextCharge(cards.value) },
  { key: 'other' as const, tile: 'Préstamos y otras deudas', title: 'Tus préstamos y otras deudas', add: 'Nuevo préstamo', empty: 'Aún no tienes préstamos. Añade el del coche, la hipoteca o lo que debas a alguien.', items: loans.value, balance: balanceOf(loans.value), next: nextCharge(loans.value) }
]);
const tab = ref<'card' | 'other'>(debts.debts.some(d => d.kind === 'card') || !debts.debts.length ? 'card' : 'other');
// Los datos pueden llegar después de abrir la vista: sin tarjetas pero con préstamos, se muestra directamente lo que hay.
watch(() => debts.debts.length, () => {
  if (!cards.value.length && loans.value.length) tab.value = 'other';
});
const current = computed(() => groups.value.find(g => g.key === tab.value) ?? groups.value[0]);

const detailId = ref<string | null>(null);
const detail = computed(() => debts.debts.find(d => d.id === detailId.value));
const detailOpen = computed({
  get: () => !!detail.value,
  set: open => {
    if (!open) detailId.value = null;
  }
});

const formOpen = ref(false);
const editing = ref<Debt | null>(null);
const confirmingDelete = ref(false);
const kind = ref<string>('card');
const skin = ref(DEFAULT_SKIN);
const bannerSkin = ref(ART_SETS.loan[0].id);
const lenderChoice = ref(BANKS[0]);
const lenderOther = ref('');
const receive = ref(true);
const receivedAmount = ref('');
const receivedDate = ref(today());
const receivedError = ref('');
const icon = ref('banco');
const name = ref('');
const balance = ref('');
const limit = ref('');
const apr = ref('');
const minPayment = ref('');
const dueDay = ref('');
const errors = reactive({ name: '', balance: '', limit: '', apr: '', minPayment: '', dueDay: '' });

interface PlanRow { name: string; total: string; months: string; paid: string; error: string }
const planRows = ref<PlanRow[]>([]);
const addPlanRow = () => planRows.value.push({ name: '', total: '', months: '', paid: '', error: '' });

// Una fila válida da el total, los pagos y los ya hechos; null si falta algo o no cuadra.
function parseRow(row: PlanRow) {
  const total = parseMoney(row.total);
  const months = Number(row.months);
  const paid = row.paid.trim() ? Number(row.paid) : 0;
  if (!total || total <= 0 || !Number.isInteger(months) || months < 1 || months > 120) return null;
  if (!Number.isInteger(paid) || paid < 0 || paid >= months) return null;
  return { total, months, paid };
}

function rowSummary(row: PlanRow) {
  const parsed = parseRow(row);
  if (!parsed) return '';
  const first = Math.floor(parsed.total / parsed.months);
  const left = parsed.months - parsed.paid;
  return `${parsed.months === 1 ? '1 pago' : `${parsed.months} pagos`} de ${formatMoney(first)} · te quedan ${left} (${formatMoney(parsed.total - first * parsed.paid)})`;
}

const rowsParsed = computed(() => planRows.value.map(parseRow).filter(r => r !== null));
const rowsBalance = computed(() => rowsParsed.value.reduce((sum, r) => sum + r.total - Math.floor(r.total / r.months) * r.paid, 0));
const rowsMonthly = computed(() => rowsParsed.value.reduce((sum, r) => sum + Math.floor(r.total / r.months), 0));

const toInput = (cents: number) => (cents > 0 ? (cents / 100).toFixed(2).replace('.', ',') : '');

function resetErrors() {
  Object.assign(errors, { name: '', balance: '', limit: '', apr: '', minPayment: '', dueDay: '' });
}

// Las financiaciones que salen de gastos del mes se gestionan desde la tarjeta; aquí solo las que el usuario escribió.
const manualPlans = (debt: Debt) => (debt.plans ?? []).filter(p => !p.source);

function openNew(group: 'card' | 'other') {
  editing.value = null;
  resetAccount();
  kind.value = group === 'card' ? 'card' : 'loan';
  skin.value = DEFAULT_SKIN;
  bannerSkin.value = ART_SETS.loan[debts.debts.length % ART_SETS.loan.length].id;
  lenderChoice.value = BANKS[0];
  lenderOther.value = '';
  receive.value = true;
  receivedAmount.value = '';
  receivedDate.value = today();
  receivedError.value = '';
  icon.value = 'banco';
  name.value = balance.value = limit.value = apr.value = minPayment.value = dueDay.value = '';
  planRows.value = [];
  resetErrors();
  confirmingDelete.value = false;
  formOpen.value = true;
}

function edit(debt: Debt) {
  resetAccount(debt.accountId);
  detailId.value = null;
  editing.value = debt;
  skin.value = debt.skin ?? DEFAULT_SKIN;
  bannerSkin.value = debt.skin ?? artByKey('loan', debt.id);
  const known = BANKS.includes(debt.lender ?? '');
  lenderChoice.value = !debt.lender || known ? debt.lender || BANKS[0] : OTHER_LENDER;
  lenderOther.value = debt.lender && !known ? debt.lender : '';
  icon.value = debt.icon ?? (debt.kind === 'other' ? 'familia' : 'banco');
  kind.value = debt.kind;
  name.value = debt.name;
  balance.value = toInput(debt.balanceCents);
  limit.value = toInput(debt.limitCents);
  apr.value = debt.aprPercent > 0 ? String(debt.aprPercent).replace('.', ',') : '';
  minPayment.value = toInput(debt.minPaymentCents);
  dueDay.value = debt.dueDay > 0 ? String(debt.dueDay) : '';
  planRows.value = manualPlans(debt).map(plan => ({
    name: plan.name,
    total: toInput(plan.totalCents),
    months: String(plan.months),
    paid: String(planPaidCount(plan, closedMonth(debt))),
    error: ''
  }));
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
  const isCard = kind.value === 'card';
  const balanceCents = isCard ? 0 : parseMoney(balance.value);
  const limitCents = isCard ? optionalMoney(limit.value) : 0;
  const minCents = isCard ? 0 : optionalMoney(minPayment.value);
  const aprValue = !isCard && apr.value.trim() ? Number(apr.value.replace(',', '.')) : 0;
  const day = dueDay.value.trim() ? Number(dueDay.value) : 0;

  if (!name.value.trim()) errors.name = 'Ponle un nombre.';
  if (balanceCents === null) errors.balance = 'Escribe un importe válido.';
  if (limitCents === null) errors.limit = 'Escribe un importe válido.';
  if (minCents === null) errors.minPayment = 'Escribe un importe válido.';
  if (!Number.isFinite(aprValue) || aprValue < 0 || aprValue > 100) errors.apr = 'Entre 0 y 100.';
  if (!Number.isInteger(day) || day < 0 || day > 31) errors.dueDay = 'Un día entre 1 y 31.';

  let plansError = false;
  for (const row of planRows.value) {
    row.error = isCard && !parseRow(row) ? 'Revisa el importe, los pagos totales y los ya pagados (menos que el total).' : '';
    plansError ||= !!row.error;
  }
  const grants = kind.value === 'loan' && !editing.value && receive.value;
  const receivedCents = grants ? (receivedAmount.value.trim() ? parseMoney(receivedAmount.value) : balanceCents) : 0;
  receivedError.value = grants && (receivedCents === null || receivedCents <= 0) ? 'Escribe el importe que te han ingresado.' : '';
  if (receivedError.value || Object.values(errors).some(Boolean) || plansError || balanceCents === null || limitCents === null || minCents === null) return;

  const closedThrough = editing.value ? closedMonth(editing.value) : shiftMonth(currentMonth(), -1);
  const data = { name: name.value.trim(), kind: kind.value as DebtKind, balanceCents, limitCents, aprPercent: aprValue, minPaymentCents: minCents, dueDay: day, ...(isCard ? { skin: skin.value } : { skin: bannerSkin.value, icon: icon.value }) };

  let saved: Omit<Debt, 'id'> & { id?: string } = { ...editing.value, ...data, closedThrough };
  const lender = kind.value === 'loan' ? (lenderChoice.value === OTHER_LENDER ? lenderOther.value.trim() : lenderChoice.value) : '';
  if (lender) saved.lender = lender;
  else delete saved.lender;
  const accountData = accountPayload();
  if ('accountId' in accountData) saved.accountId = accountData.accountId;
  else delete saved.accountId;
  if (isCard) {
    // La primera cuota que falta es la del próximo cargo; hacia atrás se cuentan los pagos que el usuario ya hizo.
    const next = shiftMonth(closedThrough, 1);
    const manual: FinancingPlan[] = planRows.value.map(row => {
      const parsed = parseRow(row)!;
      return { id: crypto.randomUUID(), name: row.name.trim() || 'Financiación', totalCents: parsed.total, months: parsed.months, startMonth: shiftMonth(next, -parsed.paid) };
    });
    const plans = [...(editing.value?.plans ?? []).filter(p => p.source), ...manual];
    saved = { ...saved, plans, balanceCents: plansBalance(plans, closedThrough), minPaymentCents: 0 };
  }

  let created: Debt | undefined;
  const ok = editing.value ? await debts.update(saved as Debt) : !!(created = await debts.add(saved as Omit<Debt, 'id'>));
  if (ok && created && grants && receivedCents) {
    const category = await categories.ensure('Préstamos', 'income', 3);
    if (category) await transactions.add({ type: 'income', description: `Préstamo: ${created.name}`, categoryId: category.id, amountCents: receivedCents, date: receivedDate.value || today(), loanOf: created.id, ...accountData });
  }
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
const financeMonths = ref('3');
const financeError = ref('');
const financeMonthsError = ref('');

function openFinance(debt: Debt, statement: Statement) {
  detailId.value = null;
  const current = debt.plans?.find(p => p.source === statement.month);
  financing.value = { debt, month: statement.month, spent: statement.spent };
  financeAmount.value = current ? toInput(current.totalCents) : '';
  financeMonths.value = String(current?.months ?? 3);
  financeError.value = financeMonthsError.value = '';
  financeOpen.value = true;
}

// El plan nuevo sustituye al que ya hubiera para ese mes; con 0 € se quita.
function plansWithFinance(debt: Debt, month: string, cents: number, months: number): FinancingPlan[] {
  const others = (debt.plans ?? []).filter(p => p.source !== month);
  if (cents <= 0) return others;
  const label = monthLabel(month).split(' ')[0].toLowerCase();
  return [...others, { id: crypto.randomUUID(), name: `Gastos de ${label}`, totalCents: cents, months, startMonth: shiftMonth(month, 1), source: month }];
}

function readFinance() {
  const cents = financeAmount.value.trim() ? parseMoney(financeAmount.value) : 0;
  const months = Number(financeMonths.value);
  return { cents, months };
}

const financePreview = computed(() => {
  if (!financing.value) return null;
  const { cents, months } = readFinance();
  if (cents === null || cents < 0 || cents > financing.value.spent || !Number.isInteger(months) || months < 1 || months > 120) return null;
  const { debt, month } = financing.value;
  const next = { ...debt, plans: plansWithFinance(debt, month, cents, months) };
  return statementsFor(next, transactions.transactions, today()).find(s => s.month === month) ?? null;
});

const financeInstallment = computed(() => {
  const { cents, months } = readFinance();
  if (!cents || cents <= 0 || !Number.isInteger(months) || months < 1) return '';
  return `${months === 1 ? '1 pago' : `${months} pagos`} de ${formatMoney(Math.floor(cents / months))} desde el cargo de ${financing.value ? monthLabel(shiftMonth(financing.value.month, 2)).toLowerCase() : ''}`;
});

async function submitFinance() {
  if (!financing.value) return;
  const { cents, months } = readFinance();
  financeError.value = financeMonthsError.value = '';
  if (cents === null || cents < 0) financeError.value = 'Escribe un importe válido.';
  else if (cents > financing.value.spent) financeError.value = 'No puedes financiar más de lo gastado.';
  if (!Number.isInteger(months) || months < 1 || months > 120) financeMonthsError.value = 'Entre 1 y 120 pagos.';
  if (financeError.value || financeMonthsError.value || cents === null) return;

  const { debt, month } = financing.value;
  if (await debts.update({ ...debt, plans: plansWithFinance(debt, month, cents, months) })) {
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
  detailId.value = null;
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
