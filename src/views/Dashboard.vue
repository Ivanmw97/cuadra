<template>
  <PageHeader :title="greeting" :subtitle="`Resumen de ${monthLabel(month).toLowerCase()}`">
    <MonthPicker v-model="month" />
    <AppButton :icon="Plus" @click="openNew">Nuevo movimiento</AppButton>
  </PageHeader>

  <div v-if="insight" class="flex flex-wrap items-center gap-3.5 rounded-2xl bg-accent-soft px-5 py-4 text-[15px] font-medium">
    <ChartColumn :size="22" class="text-accent" aria-hidden="true" />
    <p class="min-w-60 flex-1">{{ insight }}</p>
    <RouterLink to="/stats" class="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
      Ver estadísticas <ArrowRight :size="16" aria-hidden="true" />
    </RouterLink>
  </div>

  <section class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <AppCard class="flex flex-col gap-4.5 sm:p-6">
      <div class="flex flex-wrap items-end gap-4">
        <div class="flex min-w-52 flex-1 flex-col gap-2">
          <span class="text-[13px] font-medium text-muted">Saldo disponible este mes</span>
          <span :class="['font-display text-[40px] font-bold leading-none tabular-nums', summary.balance < 0 ? 'text-neg' : '']">{{ formatMoney(summary.balance) }}</span>
        </div>
        <div class="flex flex-wrap gap-2">
          <Chip v-if="balanceDiff !== null" :tone="balanceDiff >= 0 ? 'good' : 'bad'">{{ formatSigned(balanceDiff) }} que en {{ prevMonthName }}</Chip>
          <Chip v-if="isCurrentMonth && hasData" tone="neutral">Fin de mes estimado: {{ formatMoney(projection) }}</Chip>
        </div>
      </div>
      <ChartCanvas v-if="hasData" :build="balanceChart" label="Evolución del saldo a lo largo del mes" :height="230" />
      <EmptyState v-else :icon="ChartColumn" title="Aún no hay movimientos este mes" text="Añade tu primer gasto o ingreso y aquí verás cómo evoluciona tu saldo." />
    </AppCard>

    <QuickAdd />
  </section>

  <section class="grid gap-4 md:grid-cols-3" aria-label="Resumen del mes">
    <AppCard v-for="kpi in kpis" :key="kpi.label" class="flex items-center gap-3 p-5!">
      <div class="flex min-w-0 flex-1 flex-col gap-2">
        <span class="text-[13px] font-medium text-muted">{{ kpi.label }}</span>
        <span :class="['whitespace-nowrap font-display text-[26px] font-bold leading-[1.1] tabular-nums', kpi.tone]">{{ kpi.value }}</span>
        <span class="text-[13px] text-muted">{{ kpi.hint }}</span>
      </div>
      <Sparkline :values="kpi.series" :color="kpi.color" />
    </AppCard>
  </section>

  <section class="grid gap-4 lg:grid-cols-[3fr_2fr]">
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
        <RouterLink to="/budgets" class="text-[13px] font-semibold text-accent hover:underline">Ver todos</RouterLink>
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

  <AppCard class="flex flex-col gap-3.5">
    <div class="flex items-center">
      <h2 class="flex-1 font-display text-base font-semibold">Próximos 14 días</h2>
      <RouterLink to="/settings" class="text-[13px] font-semibold text-accent hover:underline">Gestionar recurrentes</RouterLink>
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

  <section class="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
    <AppCard class="flex flex-col gap-3">
      <div class="flex items-center">
        <h2 class="flex-1 font-display text-base font-semibold">Últimos movimientos</h2>
        <RouterLink to="/transactions" class="text-[13px] font-semibold text-accent hover:underline">Ver movimientos</RouterLink>
      </div>
      <div v-if="recent.length" class="overflow-x-auto">
        <table class="w-full min-w-120 border-collapse text-sm">
          <thead>
            <tr class="text-left text-xs font-semibold uppercase tracking-wide text-muted">
              <th scope="col" class="pb-3 pr-3">Fecha</th>
              <th scope="col" class="pb-3 px-3">Descripción</th>
              <th scope="col" class="pb-3 px-3">Categoría</th>
              <th scope="col" class="pb-3 pl-3 text-right">Importe</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in recent" :key="item.id" class="cursor-pointer border-t border-line hover:bg-hover" @click="edit(item)">
              <td class="whitespace-nowrap py-3.5 pr-3 text-[13px] text-muted">{{ shortDate(item.date) }}</td>
              <td class="px-3 py-3.5 font-medium">{{ item.description }}</td>
              <td class="px-3 py-3.5">
                <span class="inline-flex items-center gap-2 text-muted"><CategoryDot :color="categories.byId(item.categoryId)?.color ?? 4" />{{ categories.byId(item.categoryId)?.name ?? 'Sin categoría' }}</span>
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
      <AppCard class="flex flex-col gap-4">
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
            <button type="button" class="min-h-9 w-fit text-xs font-semibold text-accent hover:underline" @click="contribute(goal)">Aportar</button>
          </li>
        </ul>
        <p v-else class="text-sm text-muted">Define una meta, como un viaje o un colchón, y ve cuánto llevas.</p>
      </AppCard>

      <AppCard class="flex flex-col gap-3.5">
        <div class="flex items-center">
          <h2 class="flex-1 font-display text-base font-semibold">Deudas</h2>
          <RouterLink to="/debts" class="text-[13px] font-semibold text-accent hover:underline">Ver todas</RouterLink>
        </div>
        <template v-if="debts.debts.length">
          <p class="font-display text-2xl font-bold tabular-nums text-neg">{{ formatMoney(debtTotal) }}</p>
          <p class="text-[13px] text-muted">{{ debts.debts.length }} {{ debts.debts.length === 1 ? 'deuda' : 'deudas' }} · pagos mínimos {{ formatMoney(debtMinimum) }} al mes</p>
        </template>
        <p v-else class="text-sm text-muted">Registra tarjetas o préstamos si quieres seguir lo que debes.</p>
      </AppCard>

      <AppCard class="flex flex-col gap-3.5">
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

  <TransactionForm v-model="formOpen" :editing="editing" />

  <AppModal v-model="goalOpen" title="Nueva meta de ahorro">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="createGoal">
      <AppField v-model="goalName" label="Nombre" placeholder="Ej. Viaje a Japón" :error="goalErrors.name" />
      <AppField v-model="goalTarget" label="Objetivo (€)" inputmode="decimal" placeholder="0,00" :error="goalErrors.target" />
      <div class="flex justify-end gap-2.5">
        <AppButton variant="ghost" @click="goalOpen = false">Cancelar</AppButton>
        <AppButton type="submit">Crear meta</AppButton>
      </div>
    </form>
  </AppModal>

  <AppModal v-model="contributeOpen" :title="`Aportar a ${contributing?.name ?? ''}`">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="saveContribution">
      <AppField v-model="contribution" label="Importe (€)" inputmode="decimal" placeholder="0,00" :error="contributionError" />
      <div class="flex justify-end gap-2.5">
        <AppButton variant="ghost" @click="contributeOpen = false">Cancelar</AppButton>
        <AppButton type="submit">Aportar</AppButton>
      </div>
    </form>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { ArrowRight, ChartColumn, Plus, Repeat } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppCard from '../components/ui/AppCard.vue';
import AppField from '../components/ui/AppField.vue';
import AppModal from '../components/ui/AppModal.vue';
import CategoryDot from '../components/ui/CategoryDot.vue';
import ChartCanvas from '../components/ui/ChartCanvas.vue';
import Chip from '../components/ui/Chip.vue';
import DonutChart from '../components/ui/DonutChart.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import MonthPicker from '../components/ui/MonthPicker.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import ProgressBar from '../components/ui/ProgressBar.vue';
import Sparkline from '../components/ui/Sparkline.vue';
import UserAvatar from '../components/ui/Avatar.vue';
import QuickAdd from '../components/QuickAdd.vue';
import TransactionForm from '../components/TransactionForm.vue';
import { useBudgetStore } from '../store/budgets';
import { useCategoryStore } from '../store/categories';
import { useDebtStore } from '../store/debts';
import { useGoalStore } from '../store/goals';
import { useRecurringStore } from '../store/recurring';
import { useSpaceStore } from '../store/spaces';
import { useTransactionStore } from '../store/transactions';
import { useUserStore } from '../store/user';
import { useProfile } from '../composables/useProfile';
import { useToast } from '../composables/useToast';
import { budgetStatus } from '../lib/budgets';
import { cssVar } from '../lib/chartTheme';
import { addDays, currentMonth, daysInMonth, monthLabel, shiftMonth, shortDate, today } from '../lib/dates';
import { formatMoney, formatSigned, parseMoney } from '../lib/money';
import { balances, settlements } from '../lib/split';
import { balanceSeries, expensesByCategory, inMonth, projectedBalance, spentByCategory, totals } from '../lib/summary';
import type { Goal } from '../types/Goal';
import type { Transaction } from '../types/Transaction';

const transactions = useTransactionStore();
const budgets = useBudgetStore();
const categories = useCategoryStore();
const goals = useGoalStore();
const debts = useDebtStore();
const recurring = useRecurringStore();
const spaces = useSpaceStore();
const userStore = useUserStore();
const toast = useToast();
const { displayName } = useProfile();

const month = ref(currentMonth());
const formOpen = ref(false);
const editing = ref<Transaction | null>(null);

const isCurrentMonth = computed(() => month.value === currentMonth());
const elapsedDays = computed(() => (isCurrentMonth.value ? Number(today().slice(8, 10)) : daysInMonth(month.value)));

const monthTransactions = computed(() => inMonth(transactions.transactions, month.value));
const summary = computed(() => totals(monthTransactions.value));
const hasData = computed(() => monthTransactions.value.length > 0);
const byCategory = computed(() => expensesByCategory(monthTransactions.value, categories.categories));
const recent = computed(() => transactions.transactions.slice(0, 7));

const projection = computed(() => projectedBalance(summary.value.income, summary.value.expense, elapsedDays.value, month.value));

const prevMonth = computed(() => shiftMonth(month.value, -1));
const prevMonthName = computed(() => monthLabel(prevMonth.value).split(' ')[0].toLowerCase());
const prevTransactions = computed(() => inMonth(transactions.transactions, prevMonth.value));

// Se compara con el mismo tramo del mes anterior para que sea justo a mitad de mes.
const prevDay = computed(() => Math.min(elapsedDays.value, daysInMonth(prevMonth.value)));
const prevSpentSameSpan = computed(() => totals(prevTransactions.value.filter(t => Number(t.date.slice(8, 10)) <= prevDay.value)).expense);
const balanceDiff = computed(() => {
  if (!prevTransactions.value.length) return null;
  const prevBalance = balanceSeries(transactions.transactions, prevMonth.value, prevDay.value)[prevDay.value - 1];
  return summary.value.balance - prevBalance;
});

const greeting = computed(() => {
  const hour = new Date().getHours();
  const salute = hour < 13 ? 'Buenos días' : hour < 21 ? 'Buenas tardes' : 'Buenas noches';
  const name = displayName.value.split(' ')[0];
  return name && name !== 'Invitado' ? `${salute}, ${name}` : salute;
});

const insight = computed(() => {
  if (!hasData.value) return 'Añade tu primer movimiento y aquí verás cómo va tu mes.';

  const parts: string[] = [];
  if (prevSpentSameSpan.value > 0) {
    const pct = Math.round((Math.abs(summary.value.expense - prevSpentSameSpan.value) / prevSpentSameSpan.value) * 100);
    const less = summary.value.expense <= prevSpentSameSpan.value;
    parts.push(`Llevas un ${pct} % ${less ? 'menos' : 'más'} de gasto que en ${prevMonthName.value}.`);
  }
  if (isCurrentMonth.value && summary.value.income > 0) {
    parts.push(`Al ritmo actual cerrarás ${monthLabel(month.value).split(' ')[0].toLowerCase()} con ${formatMoney(projection.value)} de saldo.`);
  }
  return parts.join(' ');
});

function cumulative(type: 'income' | 'expense'): number[] {
  const perDay = new Array<number>(elapsedDays.value).fill(0);
  for (const t of monthTransactions.value) {
    const day = Number(t.date.slice(8, 10));
    if (t.type === type && day <= perDay.length) perDay[day - 1] += t.amountCents;
  }
  let run = 0;
  return perDay.map(v => (run += v));
}

const kpis = computed(() => {
  const income = cumulative('income');
  const expense = cumulative('expense');
  const rate = income.map((inc, i) => (inc > 0 ? ((inc - expense[i]) / inc) * 100 : 0));
  const count = (type: string) => monthTransactions.value.filter(t => t.type === type).length;
  return [
    { label: 'Ingresos', value: `+${formatMoney(summary.value.income)}`, tone: 'text-accent', hint: `${count('income')} ${count('income') === 1 ? 'movimiento' : 'movimientos'}`, series: income, color: 'var(--accent)' },
    { label: 'Gastos', value: `−${formatMoney(summary.value.expense)}`, tone: 'text-neg', hint: `${count('expense')} ${count('expense') === 1 ? 'movimiento' : 'movimientos'}`, series: expense, color: 'var(--neg)' },
    { label: 'Ahorro', value: summary.value.income > 0 ? `${summary.value.savingsRate} %` : '—', tone: '', hint: 'de tus ingresos del mes', series: rate, color: 'var(--cat-1)' }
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
  const data = balanceSeries(transactions.transactions, month.value, lastDay).map(c => c / 100);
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

const goalOpen = ref(false);
const goalName = ref('');
const goalTarget = ref('');
const goalErrors = reactive({ name: '', target: '' });

async function createGoal() {
  const target = parseMoney(goalTarget.value);
  goalErrors.name = goalName.value.trim() ? '' : 'Ponle un nombre.';
  goalErrors.target = target && target > 0 ? '' : 'Escribe un objetivo mayor que 0.';
  if (goalErrors.name || goalErrors.target || !target) return;

  const created = await goals.add({ name: goalName.value.trim(), targetCents: target, savedCents: 0, color: goals.goals.length % 8 });
  if (created) {
    toast.success('Meta creada');
    goalOpen.value = false;
    goalName.value = '';
    goalTarget.value = '';
  }
}

const contributeOpen = ref(false);
const contributing = ref<Goal | null>(null);
const contribution = ref('');
const contributionError = ref('');

function contribute(goal: Goal) {
  contributing.value = goal;
  contribution.value = '';
  contributionError.value = '';
  contributeOpen.value = true;
}

async function saveContribution() {
  const cents = parseMoney(contribution.value);
  if (!cents || cents <= 0 || !contributing.value) {
    contributionError.value = 'Escribe un importe mayor que 0.';
    return;
  }
  const ok = await goals.update({ ...contributing.value, savedCents: contributing.value.savedCents + cents });
  if (ok) {
    toast.success('Aportación guardada');
    contributeOpen.value = false;
  }
}
</script>
