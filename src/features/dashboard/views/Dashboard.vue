<template>
  <PageHeader :title="greeting" :subtitle="`Resumen de ${monthLabel(month).toLowerCase()}${viewAccount ? ` · ${viewAccount.name}` : ''}${scopeHint}`">
    <AppSelect v-if="accounts.active.length > 1" v-model="accountView" class="max-sm:min-w-32 max-sm:flex-1" label="Cuenta" hide-label :options="accountOptions" />
    <ScopeFilter />
    <MonthPicker v-model="month" />
    <AppButton variant="ghost" :icon="SlidersHorizontal" @click="customizeOpen = true"><span class="max-sm:sr-only">Personalizar</span></AppButton>
    <AppButton class="max-sm:flex-1" :icon="Plus" @click="openNew">Nuevo movimiento</AppButton>
  </PageHeader>

  <section v-if="isVisible('saldo')" class="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[3fr_2fr]" :style="{ order: orderOf('saldo') }">
    <AppCard class="flex flex-col gap-4.5 sm:p-6">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex min-w-52 flex-1 flex-col gap-2">
          <span class="text-[13px] font-medium text-muted">{{ viewAccount ? `Saldo de ${viewAccount.name}` : "Saldo disponible" }}</span>
          <span :class="['font-display text-[clamp(1.875rem,10.3vw,2.5rem)] font-bold leading-none tabular-nums', balanceNow < 0 ? 'text-neg' : '']"><AnimatedMoney :cents="balanceNow" /></span>
        </div>
        <div class="flex flex-wrap gap-2">
          <Chip :tone="realSummary.balance >= 0 ? 'good' : 'bad'">{{ formatSigned(realSummary.balance) }} {{ isCurrentMonth ? 'este mes' : 'ese mes' }}</Chip>
          <Chip v-if="balanceDiff !== null" :tone="balanceDiff >= 0 ? 'good' : 'bad'">{{ formatSigned(balanceDiff) }} que en {{ prevMonthName }}</Chip>
          <Chip v-if="isCurrentMonth && hasData" tone="neutral">Fin de mes estimado: {{ formatMoney(openingBalance + projection) }}</Chip>
          <Chip v-if="isCurrentMonth && cardOutflow > 0" tone="warn">Cargos de tarjeta por venir: −{{ formatMoney(cardOutflow) }}</Chip>
        </div>
      </div>
      <ChartCanvas v-if="hasData" :key="`${accountView}-${openingBalance}`" :build="balanceChart" label="Evolución del saldo a lo largo del mes" :height="230" />
      <EmptyState v-else :icon="ChartColumn" title="Aún no hay movimientos este mes" text="Añade tu primer gasto o ingreso y aquí verás cómo evoluciona tu saldo." />
    </AppCard>

    <QuickAdd />
  </section>

  <section v-if="isVisible('kpis')" class="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3" aria-label="Resumen del mes" :style="{ order: orderOf('kpis') }">
    <AppCard v-for="kpi in kpis" :key="kpi.label" class="flex items-center gap-3 p-5!">
      <div class="flex min-w-0 flex-1 flex-col gap-2">
        <span class="text-[13px] font-medium text-muted">{{ kpi.label }}</span>
        <span :class="['whitespace-nowrap font-display text-[26px] font-bold leading-[1.1] tabular-nums', kpi.tone]"><AnimatedMoney v-if="kpi.cents !== undefined" :cents="kpi.cents" :prefix="kpi.prefix" /><template v-else>{{ kpi.value }}</template></span>
        <span class="text-[13px] text-muted">{{ kpi.hint }}</span>
      </div>
      <Sparkline :values="kpi.series" :color="kpi.color" />
    </AppCard>
  </section>

  <AppCard v-if="isVisible('tarjetas') && cardPlan.length && isCurrentMonth" class="flex flex-col gap-4" :style="{ order: orderOf('tarjetas') }">
    <div class="flex items-center">
      <h2 class="flex-1 font-display text-base font-semibold">Tarjetas: lo que saldrá de tu cuenta</h2>
      <RouterLink to="/debts" class="text-[13px] font-semibold text-accent hover:underline max-md:inline-flex max-md:min-h-11 max-md:items-center">Gestionar</RouterLink>
    </div>
    <ul class="grid gap-3 md:grid-cols-2">
      <li v-for="s in cardPlan" :key="`${s.card.id}-${s.month}`" class="flex flex-col gap-2 rounded-xl bg-hover p-4 text-sm">
        <div class="flex items-center justify-between gap-2">
          <span class="font-medium">{{ s.card.name }} · gastos de {{ monthLabel(s.month).split(' ')[0].toLowerCase() }}</span>
          <span class="font-semibold tabular-nums">{{ formatMoney(s.spent) }}</span>
        </div>
        <div class="flex justify-between text-[13px] text-muted"><span>Sale de tu cuenta el {{ shortDate(s.chargeOn) }}</span><span class="tabular-nums text-neg">−{{ formatMoney(s.toPay) }}</span></div>
        <div v-if="s.financed > 0" class="flex justify-between text-[13px] text-muted"><span>Financiado: se queda en tu cuenta</span><span class="tabular-nums text-accent">+{{ formatMoney(s.financed) }}</span></div>
        <div class="flex justify-between text-[13px] text-muted"><span>Deuda financiada de la tarjeta</span><span class="tabular-nums">{{ formatMoney(s.card.balanceCents) }} → {{ formatMoney(s.balanceAfter) }}</span></div>
      </li>
    </ul>
  </AppCard>

  <section v-if="isVisible('gasto')" class="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[3fr_2fr]" :style="{ order: orderOf('gasto') }">
    <AppCard class="flex flex-col gap-4.5">
      <h2 class="font-display text-base font-semibold">Gasto por categoría</h2>
      <div v-if="byCategory.length" class="flex flex-wrap items-center gap-6">
        <DonutChart :items="byCategory.map(c => ({ key: c.categoryId, value: c.cents, color: c.color }))" label="Gasto por categoría" :center-value="formatMoney(summary.expense)" center-label="gastado" />
        <ul class="flex min-w-56 flex-1 flex-col gap-3">
          <li v-for="item in legend" :key="item.key" class="flex items-center gap-2.5 text-sm">
            <span class="size-2.5 shrink-0 rounded-[3px]" :style="{ background: `var(--cat-${item.color % 8})` }" aria-hidden="true" />
            <span class="flex-1 truncate">{{ item.name }}</span>
            <span class="tabular-nums text-muted">{{ item.percent }} %</span>
            <span class="min-w-21 text-right font-semibold tabular-nums">{{ formatMoney(item.cents) }}</span>
          </li>
        </ul>
      </div>
      <p v-else class="text-sm text-muted">Sin gastos este mes.</p>
    </AppCard>

    <AppCard class="flex flex-col gap-4.5">
      <div class="flex items-center">
        <h2 class="flex-1 font-display text-base font-semibold">Presupuestos</h2>
        <RouterLink to="/budgets" class="text-[13px] font-semibold text-accent hover:underline max-md:inline-flex max-md:min-h-11 max-md:items-center">Ver todos</RouterLink>
      </div>
      <ul v-if="budgetRows.length" class="flex flex-col gap-4.5">
        <li v-for="row in budgetRows.slice(0, 4)" :key="row.id" class="flex flex-col gap-2">
          <div class="flex items-center gap-2 text-sm font-medium">
            <span class="flex-1 truncate">{{ row.name }}</span>
            <span class="font-normal tabular-nums text-muted">{{ formatMoney(row.spent) }} / {{ formatMoney(row.limit) }}</span>
          </div>
          <ProgressBar :percent="row.status.percent" :tone="row.status.tone" :label="`Presupuesto de ${row.name}`" />
          <div><Chip :tone="row.status.tone">{{ row.status.percent }} % · {{ row.status.label }}</Chip></div>
        </li>
      </ul>
      <p v-else class="text-sm text-muted">Crea un presupuesto para controlar lo que gastas en cada categoría.</p>
    </AppCard>
  </section>

  <AppCard v-if="isVisible('proximos')" class="flex flex-col gap-3.5" :style="{ order: orderOf('proximos') }">
    <div class="flex items-center">
      <h2 class="flex-1 font-display text-base font-semibold">Próximos 14 días</h2>
      <RouterLink to="/fixed" class="text-[13px] font-semibold text-accent hover:underline max-md:inline-flex max-md:min-h-11 max-md:items-center">Gastos fijos</RouterLink>
    </div>
    <ul v-if="upcoming.length" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <li v-for="rule in upcoming" :key="rule.id" class="flex flex-col gap-2.5 rounded-xl bg-hover p-3.5">
        <span class="flex items-center gap-2 text-xs font-semibold text-muted">
          <Repeat :size="14" aria-hidden="true" /> {{ rule.nextDate === today() ? 'Hoy' : shortDate(rule.nextDate) }}
        </span>
        <span class="truncate text-sm font-semibold">{{ rule.description }}</span>
        <span :class="['font-display text-base font-bold tabular-nums', rule.type === 'income' ? 'text-accent' : '']">
          {{ rule.type === 'income' ? '+' : '−' }}{{ formatMoney(rule.amountCents) }}
        </span>
      </li>
    </ul>
    <p v-else class="text-sm text-muted">No tienes pagos recurrentes en los próximos días.</p>
  </AppCard>

  <section :class="['grid grid-cols-[minmax(0,1fr)] items-start gap-4', isVisible('movimientos') ? 'lg:grid-cols-[3fr_2fr]' : '']" :style="{ order: orderOf('movimientos') }">
    <AppCard v-if="isVisible('movimientos')" class="flex flex-col gap-3">
      <div class="flex items-center">
        <h2 class="flex-1 font-display text-base font-semibold">Últimos movimientos</h2>
        <RouterLink to="/transactions" class="text-[13px] font-semibold text-accent hover:underline max-md:inline-flex max-md:min-h-11 max-md:items-center">Ver movimientos</RouterLink>
      </div>
      <div v-if="recent.length" class="overflow-x-auto">
        <table class="w-full border-collapse text-sm sm:min-w-120">
          <thead>
            <tr class="text-left text-xs font-semibold uppercase tracking-wide text-muted">
              <th scope="col" class="pb-3 pr-3">Fecha</th>
              <th scope="col" class="pb-3 px-3">Descripción</th>
              <th scope="col" class="hidden pb-3 px-3 sm:table-cell">Categoría</th>
              <th scope="col" class="pb-3 pl-3 text-right">Importe</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in recent" :key="item.id" class="cursor-pointer border-t border-line hover:bg-hover" @click="edit(item)">
              <td class="whitespace-nowrap py-3.5 pr-3 text-[13px] text-muted">{{ shortDate(item.date) }}</td>
              <td class="px-3 py-3.5 font-medium">{{ item.description }}</td>
              <td class="hidden px-3 py-3.5 sm:table-cell">
                <span class="inline-flex items-center gap-2 text-muted"><IconBadge size="sm" :icon="iconIdFor(categories.byId(item.categoryId))" :color="categories.byId(item.categoryId)?.color ?? 4" />{{ categories.byId(item.categoryId)?.name ?? 'Sin categoría' }}</span>
              </td>
              <td :class="['whitespace-nowrap py-3.5 pl-3 text-right font-semibold tabular-nums', item.type === 'income' ? 'text-accent' : '']">
                {{ item.type === 'income' ? '+' : '−' }}{{ formatMoney(item.amountCents) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="py-6 text-sm text-muted">Todavía no hay movimientos.</p>
    </AppCard>

    <div class="flex flex-col gap-4">
      <AppCard v-if="isVisible('cuentas')" class="flex flex-col gap-3.5" :style="{ order: orderOf('cuentas') }">
        <div class="flex items-center">
          <h2 class="flex-1 font-display text-base font-semibold">Mis cuentas</h2>
          <RouterLink to="/accounts" class="text-[13px] font-semibold text-accent hover:underline max-md:inline-flex max-md:min-h-11 max-md:items-center">Ver cuentas</RouterLink>
        </div>
        <ul class="flex flex-col gap-2.5">
          <li v-for="account in accounts.active" :key="account.id" class="flex items-center gap-3">
            <IconBadge :icon="account.icon ?? 'banco'" :color="account.color" size="sm" />
            <span class="flex-1 truncate text-sm">{{ account.name }}</span>
            <span class="text-sm font-semibold tabular-nums">{{ formatMoney(balanceOf(account, accounts.accounts, transactions.transactions, today())) }}</span>
          </li>
        </ul>
      </AppCard>

      <AppCard v-if="isVisible('metas')" class="flex flex-col gap-4" :style="{ order: orderOf('metas') }">
        <div class="flex items-center">
          <h2 class="flex-1 font-display text-base font-semibold">Metas de ahorro</h2>
          <RouterLink to="/savings" class="flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-accent hover:underline">Ver todas</RouterLink>
        </div>
        <ul v-if="goals.goals.length" class="flex flex-col gap-4">
          <li v-for="goal in goals.goals" :key="goal.id" class="flex flex-col gap-2">
            <div class="flex items-baseline gap-2 text-sm font-medium">
              <span class="flex-1 truncate">{{ goal.name }}</span>
              <span class="font-normal tabular-nums text-muted">{{ formatMoney(goal.savedCents) }} / {{ formatMoney(goal.targetCents) }}</span>
            </div>
            <ProgressBar :percent="percentOf(goal)" :label="`Meta ${goal.name}`" />
          </li>
        </ul>
        <p v-else class="text-sm text-muted">Define una meta, como un viaje o un colchón, y ve cuánto llevas.</p>
      </AppCard>

      <AppCard v-if="isVisible('deudas')" class="flex flex-col gap-3.5" :style="{ order: orderOf('deudas') }">
        <div class="flex items-center">
          <h2 class="flex-1 font-display text-base font-semibold">Deudas</h2>
          <RouterLink to="/debts" class="text-[13px] font-semibold text-accent hover:underline max-md:inline-flex max-md:min-h-11 max-md:items-center">Ver todas</RouterLink>
        </div>
        <template v-if="debts.debts.length">
          <p class="font-display text-2xl font-bold tabular-nums text-neg">{{ formatMoney(debtTotal) }}</p>
          <p class="text-[13px] text-muted">{{ debts.debts.length }} {{ debts.debts.length === 1 ? 'deuda' : 'deudas' }} · pagos fijos {{ formatMoney(debtMinimum) }} al mes</p>
        </template>
        <p v-else class="text-sm text-muted">Registra tarjetas o préstamos si quieres seguir lo que debes.</p>
      </AppCard>

      <AppCard v-if="isVisible('espacios')" class="flex flex-col gap-3.5" :style="{ order: orderOf('espacios') }">
        <h2 class="font-display text-base font-semibold">Espacios compartidos</h2>
        <template v-if="userStore.isGuestMode"><p class="text-sm text-muted">Crea una cuenta para repartir gastos con otras personas.</p></template>
        <template v-else>
          <RouterLink v-for="(space, index) in spaceRows" :key="space.id" :to="`/spaces/${space.id}`" :class="['flex flex-col gap-2.5 rounded-xl p-4', index === 0 ? 'bg-accent-soft' : 'bg-hover']">
            <span class="flex items-center gap-2.5">
              <span class="flex-1 truncate font-display text-[15px] font-semibold">{{ space.name }}</span>
              <span class="flex -space-x-2"><UserAvatar v-for="(id, i) in space.memberIds.slice(0, 4)" :key="id" :name="space.members[id]?.name ?? '?'" :size="28" :color-index="i" /></span>
            </span>
            <span class="text-[13px] text-muted" v-html="space.summary" />
          </RouterLink>
          <p v-if="!spaceRows.length" class="text-sm text-muted">Aún no tienes espacios. Crea uno para repartir gastos con tu pareja, piso o grupo.</p>
          <RouterLink to="/spaces" class="flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-accent hover:underline"><Plus :size="14" aria-hidden="true" /> {{ spaceRows.length ? 'Ver espacios' : 'Crear espacio' }}</RouterLink>
        </template>
      </AppCard>
    </div>
  </section>

  <Onboarding />
  <AccountSetup />

  <AppModal v-model="customizeOpen" title="Personalizar el Resumen">
    <div class="flex flex-col gap-5">
      <p class="text-sm text-muted">Elige qué bloques ver y en qué orden. Se guarda en este dispositivo.</p>
      <fieldset v-for="group in blockGroups" :key="group.title" class="flex flex-col gap-1">
        <legend class="mb-1 text-[13px] font-medium text-ink">{{ group.title }}</legend>
        <p v-if="group.hint" class="mb-1 text-xs text-muted">{{ group.hint }}</p>
        <ul class="flex flex-col divide-y divide-line rounded-xl border border-line">
          <li v-for="block in ordered(group.blocks)" :key="block.id" class="flex items-center gap-1 px-3">
            <label class="flex min-h-11 flex-1 cursor-pointer items-center gap-3 text-sm">
              <input type="checkbox" class="size-5 accent-accent" :checked="isVisible(block.id)" @change="toggle(block.id)" />
              {{ block.label }}
            </label>
            <button type="button" class="flex size-11 items-center justify-center rounded-lg text-muted hover:bg-hover" :aria-label="`Subir ${block.label}`" @click="move(block.id, -1, group.blocks)"><ChevronUp :size="18" aria-hidden="true" /></button>
            <button type="button" class="flex size-11 items-center justify-center rounded-lg text-muted hover:bg-hover" :aria-label="`Bajar ${block.label}`" @click="move(block.id, 1, group.blocks)"><ChevronDown :size="18" aria-hidden="true" /></button>
          </li>
        </ul>
      </fieldset>
      <div class="flex justify-between gap-2.5">
        <AppButton variant="ghost" @click="reset">Restaurar</AppButton>
        <AppButton @click="customizeOpen = false">Listo</AppButton>
      </div>
    </div>
  </AppModal>

  <TransactionForm v-model="formOpen" :editing="editing" />
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ChartColumn, ChevronDown, ChevronUp, Plus, Repeat, SlidersHorizontal } from '@lucide/vue';
import AppButton from '@/shared/ui/AppButton.vue';
import AnimatedMoney from '@/shared/ui/AnimatedMoney.vue';
import AppCard from '@/shared/ui/AppCard.vue';
import AppModal from '@/shared/ui/AppModal.vue';
import ChartCanvas from '@/shared/ui/ChartCanvas.vue';
import Chip from '@/shared/ui/Chip.vue';
import DonutChart from '@/shared/ui/DonutChart.vue';
import EmptyState from '@/shared/ui/EmptyState.vue';
import MonthPicker from '@/shared/ui/MonthPicker.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import { ScopeFilter } from '@/features/transactions';
import { useScope } from '@/features/transactions';
import ProgressBar from '@/shared/ui/ProgressBar.vue';
import Sparkline from '@/shared/ui/Sparkline.vue';
import UserAvatar from '@/shared/ui/Avatar.vue';
import { QuickAdd } from '@/features/transactions';
import { TransactionForm } from '@/features/transactions';
import { useBudgetStore } from '@/features/budgets';
import { useCategoryStore } from '@/features/categories';
import { useDebtStore } from '@/features/debts';
import { useGoalStore } from '@/features/goals';
import { useRecurringStore } from '@/features/recurring';
import { useAccountStore } from '@/features/accounts';
import { useSpaceStore } from '@/features/spaces';
import { useTransactionStore } from '@/features/transactions';
import { useUserStore } from '@/shared/session/user';
import { MAIN_BLOCKS, SIDE_BLOCKS, useDashboardLayout } from '../composables/useDashboardLayout';
import { useProfile } from '@/shared/composables/useProfile';
import { budgetStatus } from '@/features/budgets';
import { cssVar } from '@/shared/lib/chartTheme';
import { iconIdFor } from '@/shared/lib/icons';
import { useAccountView } from '@/features/accounts';
import AppSelect from '@/shared/ui/AppSelect.vue';
import { totalBalance, balanceOf } from '@/shared/lib/accounts';
import Onboarding from '../components/Onboarding.vue';
import AccountSetup from '../components/AccountSetup.vue';
import IconBadge from '@/shared/ui/IconBadge.vue';
import { addDays, currentMonth, daysInMonth, monthLabel, shiftMonth, shortDate, today } from '@/shared/lib/dates';
import { formatMoney, formatSigned } from '@/shared/lib/money';
import { balances, settlements } from '@/features/spaces';
import { statementsFor } from '@/features/debts';
import { balanceSeries, isMovement, expensesByCategory, inMonth, projectedBalance, projectedBalanceFromHistory, spentByCategory, totals } from '@/shared/lib/summary';
import type { Goal } from '@/shared/types/Goal';
import type { Transaction } from '@/shared/types/Transaction';

const transactions = useTransactionStore();
const budgets = useBudgetStore();
const categories = useCategoryStore();
const goals = useGoalStore();
const debts = useDebtStore();
const recurring = useRecurringStore();
const spaces = useSpaceStore();
const accounts = useAccountStore();
const userStore = useUserStore();
const { displayName } = useProfile();

const { orderOf, isVisible, toggle, move, reset } = useDashboardLayout();
const customizeOpen = ref(false);
const ordered = <T extends { id: string }>(blocks: readonly T[]) => [...blocks].sort((a, b) => orderOf(a.id) - orderOf(b.id));
const blockGroups: { title: string; hint: string; blocks: readonly { id: string; label: string }[] }[] = [
  { title: 'Bloques', hint: 'La columna de metas, deudas y espacios va junto a Últimos movimientos.', blocks: MAIN_BLOCKS },
  { title: 'Columna lateral', hint: '', blocks: SIDE_BLOCKS }
];

onMounted(() => {
  if (!userStore.isGuestMode) spaces.refresh();
});

const month = ref(currentMonth());
const formOpen = ref(false);
const editing = ref<Transaction | null>(null);

const isCurrentMonth = computed(() => month.value === currentMonth());
const elapsedDays = computed(() => (isCurrentMonth.value ? Number(today().slice(8, 10)) : daysInMonth(month.value)));

// El filtro cambia lo que se cuenta (ingresos, gastos, categorías, lista); el saldo es siempre el de la cuenta real.
const { scope, scopeSpace, apply: applyScope } = useScope();
const hasSpaceMoves = computed(() => transactions.transactions.some(t => t.spaceId));
const scopeHint = computed(() => (!hasSpaceMoves.value || scope.value === 'all' ? '' : scope.value === 'mine' ? ' · solo lo personal' : (scopeSpace.value ? ` · solo ${spaces.byId(scopeSpace.value)?.name ?? 'el espacio'}` : ' · solo lo de espacios')));
// Vista por cuenta: solo cuenta el dinero que entra y sale de la cuenta elegida (las compras con tarjeta no tocan ninguna hasta su cargo).
const { view: accountView, account: viewAccount, options: accountOptions, filter: filterAccount } = useAccountView();
const accountTransactions = computed(() => filterAccount(transactions.transactions));
const scoped = computed(() => applyScope(accountTransactions.value, hasSpaceMoves.value));
const monthTransactions = computed(() => inMonth(scoped.value, month.value));
const summary = computed(() => totals(monthTransactions.value));
const realSummary = computed(() => totals(inMonth(accountTransactions.value, month.value)));
const hasData = computed(() => monthTransactions.value.length > 0);
const byCategory = computed(() => expensesByCategory(monthTransactions.value, categories.categories));
const recent = computed(() => scoped.value.slice(0, 7));


const prevMonth = computed(() => shiftMonth(month.value, -1));
const prevMonthName = computed(() => monthLabel(prevMonth.value).split(' ')[0].toLowerCase());
const prevTransactions = computed(() => inMonth(accountTransactions.value, prevMonth.value));

// Cargos de tarjeta que aún caen este mes: salen de la cuenta aunque las compras fueran del mes pasado.
const pendingCardCharges = computed(() => {
  if (!isCurrentMonth.value) return 0;
  return debts.debts
    .filter(d => d.kind === 'card' && (!viewAccount.value || (d.accountId ?? accounts.mainId) === viewAccount.value.id))
    .flatMap(d => statementsFor(d, transactions.transactions, today()))
    .filter(s => !s.due && s.chargeOn.startsWith(month.value))
    .reduce((sum, s) => sum + s.toPay, 0);
});

// Para cada tarjeta, los meses aún sin cobrar: cuánto saldrá de la cuenta y cuánto se queda como deuda financiada.
const cardPlan = computed(() =>
  debts.debts
    .filter(d => d.kind === 'card')
    .flatMap(card => statementsFor(card, transactions.transactions, today()).filter(s => !s.due && (s.spent > 0 || s.toPay > 0)).map(s => ({ ...s, card })))
    .sort((a, b) => a.chargeOn.localeCompare(b.chargeOn))
);
const cardOutflow = computed(() => cardPlan.value.reduce((sum, s) => sum + s.toPay, 0));
const cardSpentThisMonth = computed(() => monthTransactions.value.filter(t => t.cardId && t.type === 'expense' && !t.transferId).reduce((sum, t) => sum + t.amountCents, 0));

// Saldo real: el inicial de las cuentas más todos sus movimientos hasta el final del mes (o hasta hoy).
const monthEnd = computed(() => (isCurrentMonth.value ? today() : `${month.value}-${String(daysInMonth(month.value)).padStart(2, '0')}`));
const balanceAt = (upTo: string) => (viewAccount.value ? balanceOf(viewAccount.value, accounts.accounts, transactions.transactions, upTo) : totalBalance(accounts.accounts, transactions.transactions, upTo));
const balanceNow = computed(() => balanceAt(monthEnd.value));
const openingBalance = computed(() => balanceAt(addDays(`${month.value}-01`, -1)));

const projection = computed(() =>
  (prevTransactions.value.length
    ? projectedBalanceFromHistory(realSummary.value.balance, prevTransactions.value, elapsedDays.value)
    : projectedBalance(realSummary.value.income, realSummary.value.expense, elapsedDays.value, month.value)) - pendingCardCharges.value
);

// Se compara con el mismo tramo del mes anterior para que sea justo a mitad de mes.
const prevDay = computed(() => Math.min(elapsedDays.value, daysInMonth(prevMonth.value)));
const balanceDiff = computed(() => {
  if (!prevTransactions.value.length) return null;
  const prevBalance = balanceSeries(transactions.transactions, prevMonth.value, prevDay.value)[prevDay.value - 1];
  return realSummary.value.balance - prevBalance;
});

const greeting = computed(() => {
  const hour = new Date().getHours();
  const salute = hour < 13 ? 'Buenos días' : hour < 21 ? 'Buenas tardes' : 'Buenas noches';
  const name = displayName.value.split(' ')[0];
  return name && name !== 'Invitado' ? `${salute}, ${name}` : salute;
});

function cumulative(type: 'income' | 'expense'): number[] {
  const perDay = new Array<number>(elapsedDays.value).fill(0);
  for (const t of monthTransactions.value) {
    const day = Number(t.date.slice(8, 10));
    if (t.type === type && !t.statementOf && !isMovement(t) && day <= perDay.length) perDay[day - 1] += t.amountCents;
  }
  let run = 0;
  return perDay.map(v => (run += v));
}

const kpis = computed(() => {
  const income = cumulative('income');
  const expense = cumulative('expense');
  const rate = income.map((inc, i) => (inc > 0 ? ((inc - expense[i]) / inc) * 100 : 0));
  const count = (type: string) => monthTransactions.value.filter(t => t.type === type && !isMovement(t)).length;
  return [
    { label: 'Ingresos', value: '', cents: summary.value.income, prefix: '+', tone: 'text-accent', hint: `${count('income')} ${count('income') === 1 ? 'movimiento' : 'movimientos'}`, series: income, color: 'var(--accent)' },
    { label: 'Gastos', value: '', cents: summary.value.expense, prefix: '−', tone: 'text-neg', hint: `${count('expense')} ${count('expense') === 1 ? 'movimiento' : 'movimientos'}${cardSpentThisMonth.value > 0 ? ` · ${formatMoney(cardSpentThisMonth.value)} con tarjeta` : ''}`, series: expense, color: 'var(--neg)' },
    { label: 'Ahorro', cents: undefined as number | undefined, prefix: '', value: summary.value.income > 0 ? `${summary.value.savingsRate} %` : '—', tone: '', hint: 'de tus ingresos del mes', series: rate, color: 'var(--cat-1)' }
  ];
});

const legend = computed(() => {
  const total = summary.value.expense || 1;
  const top = byCategory.value.slice(0, 5).map(c => ({ key: c.categoryId, name: c.name, color: c.color, cents: c.cents, percent: Math.round((c.cents / total) * 100) }));
  const rest = byCategory.value.slice(5).reduce((sum, c) => sum + c.cents, 0);
  return rest > 0 ? [...top, { key: 'rest', name: 'Otros', color: 4, cents: rest, percent: Math.round((rest / total) * 100) }] : top;
});

const budgetRows = computed(() => {
  const spent = spentByCategory(monthTransactions.value);
  return budgets.budgets
    .map(b => {
      const used = spent.get(b.categoryId) ?? 0;
      return { id: b.id, name: categories.byId(b.categoryId)?.name ?? 'Sin categoría', spent: used, limit: b.limitCents, status: budgetStatus(used, b.limitCents) };
    })
    .sort((a, b) => b.status.percent - a.status.percent);
});

const upcoming = computed(() => {
  const limit = addDays(today(), 14);
  return recurring.rules
    .filter(r => r.active && r.nextDate <= limit)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
    .slice(0, 8);
});

const spaceRows = computed(() => {
  const me = userStore.user?.id ?? '';
  return spaces.spaces.map(space => {
    const expenses = spaces.expenses[space.id] ?? [];
    const pending = expenses.filter(e => e.status === 'pending').length;
    const balance = balances(expenses, space.memberIds)[me] ?? 0;
    const debt = settlements(balances(expenses, space.memberIds)).find(t => t.from === me);
    const summaryText = balance > 0
      ? `Te deben <b style="color:var(--accent)">${formatMoney(balance)}</b> · ${pending} ${pending === 1 ? 'gasto' : 'gastos'} por pagar`
      : balance < 0 && debt
        ? `Debes <b style="color:var(--neg)">${formatMoney(debt.cents)}</b> a ${space.members[debt.to]?.name ?? 'otro miembro'}`
        : pending ? `${pending} ${pending === 1 ? 'gasto' : 'gastos'} por pagar` : 'Estáis a mano';
    return { id: space.id, name: space.name, memberIds: space.memberIds, members: space.members, summary: summaryText };
  }).slice(0, 3);
});

function balanceChart() {
  const lastDay = elapsedDays.value;
  const data = balanceSeries(accountTransactions.value, month.value, lastDay).map(c => (c + openingBalance.value) / 100);
  const accent = cssVar('--accent');
  const muted = cssVar('--muted');
  return {
    type: 'line' as const,
    data: {
      labels: data.map((_, i) => String(i + 1)),
      datasets: [{
        data, borderColor: accent, backgroundColor: `color-mix(in srgb, ${accent} 14%, transparent)`, fill: true, tension: 0.25, borderWidth: 2.6,
        pointRadius: data.map((_, i) => (i === data.length - 1 ? 5 : 0)), pointBackgroundColor: accent, pointBorderColor: cssVar('--surface'), pointBorderWidth: 3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx: { parsed: { y: number | null } }) => formatMoney(Math.round((ctx.parsed.y ?? 0) * 100)) } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: muted, maxTicksLimit: 4 } },
        y: { grid: { color: cssVar('--line') }, border: { display: false }, ticks: { color: muted, maxTicksLimit: 4, callback: (v: string | number) => (Math.abs(Number(v)) >= 1000 ? `${(Number(v) / 1000).toLocaleString('es-ES')} k` : String(v)) } }
      }
    }
  };
}

function openNew() {
  editing.value = null;
  formOpen.value = true;
}

function edit(transaction: Transaction) {
  editing.value = transaction;
  formOpen.value = true;
}

const debtTotal = computed(() => debts.debts.reduce((sum, d) => sum + d.balanceCents, 0));
const debtMinimum = computed(() => debts.debts.filter(d => d.balanceCents > 0).reduce((sum, d) => sum + d.minPaymentCents, 0));

const percentOf = (goal: Goal) => (goal.targetCents > 0 ? (goal.savedCents / goal.targetCents) * 100 : 0);
</script>
