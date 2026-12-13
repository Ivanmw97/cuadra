<template>
  <PageHeader :title="greeting" :subtitle="monthLabel(month)">
    <MonthPicker v-model="month" />
    <AppButton :icon="Plus" @click="openNew('expense')">Añadir movimiento</AppButton>
  </PageHeader>

  <AppCard v-if="insight" class="flex items-start gap-3 border-accent/30! bg-accent-soft!">
    <Sparkles :size="18" class="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
    <p class="text-sm text-ink">{{ insight }}</p>
  </AppCard>

  <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen del mes">
    <AppCard v-for="kpi in kpis" :key="kpi.label" class="flex flex-col gap-1">
      <span class="text-[13px] text-muted">{{ kpi.label }}</span>
      <span :class="['font-display text-2xl font-bold tabular-nums', kpi.tone]">{{ kpi.value }}</span>
      <span v-if="kpi.hint" class="text-xs text-muted">{{ kpi.hint }}</span>
    </AppCard>
  </section>

  <section class="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
    <AppCard class="flex flex-col gap-4">
      <h2 class="font-display text-lg font-semibold">Saldo del mes</h2>
      <ChartCanvas v-if="hasData" :build="balanceChart" label="Evolución del saldo a lo largo del mes" :height="240" />
      <EmptyState v-else :icon="ChartColumn" title="Aún no hay movimientos este mes" text="Añade tu primer gasto o ingreso y aquí verás cómo evoluciona tu saldo.">
        <AppButton :icon="Plus" @click="openNew('expense')">Añadir movimiento</AppButton>
      </EmptyState>
    </AppCard>

    <AppCard class="flex flex-col gap-4">
      <h2 class="font-display text-lg font-semibold">Gasto por categoría</h2>
      <template v-if="byCategory.length">
        <ChartCanvas :build="donutChart" label="Gasto del mes por categoría" :height="160" />
        <ul class="flex flex-col gap-2">
          <li v-for="item in byCategory.slice(0, 5)" :key="item.categoryId" class="flex items-center gap-2 text-sm">
            <CategoryDot :color="item.color" />
            <span class="flex-1 truncate">{{ item.name }}</span>
            <span class="tabular-nums text-muted">{{ formatMoney(item.cents) }}</span>
          </li>
        </ul>
      </template>
      <p v-else class="text-sm text-muted">Sin gastos este mes.</p>
    </AppCard>
  </section>

  <section class="grid gap-4 lg:grid-cols-2">
    <AppCard class="flex flex-col gap-4">
      <div class="flex items-center justify-between">
        <h2 class="font-display text-lg font-semibold">Presupuestos</h2>
        <RouterLink to="/budgets" class="text-sm font-medium text-accent hover:underline">Ver todos</RouterLink>
      </div>
      <ul v-if="budgetRows.length" class="flex flex-col gap-4">
        <li v-for="row in budgetRows.slice(0, 4)" :key="row.id" class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm">
            <span class="font-medium">{{ row.name }}</span>
            <span class="tabular-nums text-muted">{{ formatMoney(row.spent) }} / {{ formatMoney(row.limit) }}</span>
          </div>
          <ProgressBar :percent="row.status.percent" :tone="row.status.tone" :label="`Presupuesto de ${row.name}`" />
        </li>
      </ul>
      <p v-else class="text-sm text-muted">Crea un presupuesto para controlar lo que gastas en cada categoría.</p>
    </AppCard>

    <AppCard class="flex flex-col gap-4">
      <h2 class="font-display text-lg font-semibold">Próximos pagos</h2>
      <ul v-if="upcoming.length" class="flex flex-col gap-3">
        <li v-for="rule in upcoming" :key="rule.id" class="flex items-center gap-3 text-sm">
          <Repeat :size="16" class="text-muted" aria-hidden="true" />
          <span class="flex-1 truncate">{{ rule.description }}</span>
          <span class="text-muted">{{ shortDate(rule.nextDate) }}</span>
          <span class="tabular-nums font-medium">{{ formatMoney(rule.amountCents) }}</span>
        </li>
      </ul>
      <p v-else class="text-sm text-muted">No tienes pagos recurrentes. Puedes crearlos en Ajustes.</p>
    </AppCard>
  </section>

  <section class="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
    <AppCard :padded="false" class="flex flex-col">
      <div class="flex items-center justify-between px-5 pt-5 sm:px-6">
        <h2 class="font-display text-lg font-semibold">Últimos movimientos</h2>
        <RouterLink to="/transactions" class="text-sm font-medium text-accent hover:underline">Ver todos</RouterLink>
      </div>
      <TransactionList v-if="recent.length" :items="recent" @edit="edit" />
      <p v-else class="px-6 py-8 text-sm text-muted">Todavía no hay movimientos.</p>
    </AppCard>

    <AppCard class="flex flex-col gap-4">
      <div class="flex items-center justify-between">
        <h2 class="font-display text-lg font-semibold">Metas de ahorro</h2>
        <button type="button" class="flex min-h-11 items-center gap-1 text-sm font-medium text-accent hover:underline" @click="goalOpen = true">
          <Plus :size="14" aria-hidden="true" /> Nueva
        </button>
      </div>
      <ul v-if="goals.goals.length" class="flex flex-col gap-4">
        <li v-for="goal in goals.goals" :key="goal.id" class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 text-sm">
            <span class="font-medium">{{ goal.name }}</span>
            <button type="button" class="min-h-11 text-xs font-medium text-accent hover:underline" @click="contribute(goal)">Aportar</button>
          </div>
          <ProgressBar :percent="percentOf(goal)" :label="`Meta ${goal.name}`" />
          <span class="text-xs tabular-nums text-muted">{{ formatMoney(goal.savedCents) }} de {{ formatMoney(goal.targetCents) }}</span>
        </li>
      </ul>
      <p v-else class="text-sm text-muted">Define una meta, como un viaje o un colchón, y ve cuánto llevas.</p>
    </AppCard>
  </section>

  <TransactionForm v-model="formOpen" :editing="editing" :initial-type="initialType" />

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
import { ChartColumn, Plus, Repeat, Sparkles } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppCard from '../components/ui/AppCard.vue';
import AppField from '../components/ui/AppField.vue';
import AppModal from '../components/ui/AppModal.vue';
import CategoryDot from '../components/ui/CategoryDot.vue';
import ChartCanvas from '../components/ui/ChartCanvas.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import MonthPicker from '../components/ui/MonthPicker.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import ProgressBar from '../components/ui/ProgressBar.vue';
import TransactionForm from '../components/TransactionForm.vue';
import TransactionList from '../components/TransactionList.vue';
import { useBudgetStore } from '../store/budgets';
import { useCategoryStore } from '../store/categories';
import { useGoalStore } from '../store/goals';
import { useRecurringStore } from '../store/recurring';
import { useTransactionStore } from '../store/transactions';
import { useProfile } from '../composables/useProfile';
import { useToast } from '../composables/useToast';
import { budgetStatus } from '../lib/budgets';
import { categoryColor, cssVar } from '../lib/chartTheme';
import { currentMonth, daysInMonth, monthLabel, shortDate, today } from '../lib/dates';
import { formatMoney, formatSigned, parseMoney } from '../lib/money';
import { balanceSeries, expensesByCategory, inMonth, projectedBalance, spentByCategory, totals } from '../lib/summary';
import type { Goal } from '../types/Goal';
import type { Transaction, TransactionType } from '../types/Transaction';

const transactions = useTransactionStore();
const budgets = useBudgetStore();
const categories = useCategoryStore();
const goals = useGoalStore();
const recurring = useRecurringStore();
const toast = useToast();
const { displayName } = useProfile();

const month = ref(currentMonth());
const formOpen = ref(false);
const editing = ref<Transaction | null>(null);
const initialType = ref<TransactionType>('expense');

const greeting = computed(() => {
  const hour = new Date().getHours();
  const salute = hour < 13 ? 'Buenos días' : hour < 21 ? 'Buenas tardes' : 'Buenas noches';
  const name = displayName.value.split(' ')[0];
  return name && name !== 'Invitado' ? `${salute}, ${name}` : salute;
});

const monthTransactions = computed(() => inMonth(transactions.transactions, month.value));
const summary = computed(() => totals(monthTransactions.value));
const hasData = computed(() => monthTransactions.value.length > 0);
const byCategory = computed(() => expensesByCategory(monthTransactions.value, categories.categories));
const recent = computed(() => transactions.transactions.slice(0, 6));

const isCurrentMonth = computed(() => month.value === currentMonth());
const elapsedDays = computed(() => (isCurrentMonth.value ? Number(today().slice(8, 10)) : daysInMonth(month.value)));

const projection = computed(() => projectedBalance(summary.value.income, summary.value.expense, elapsedDays.value, month.value));

const kpis = computed(() => [
  { label: 'Saldo del mes', value: formatSigned(summary.value.balance), tone: summary.value.balance < 0 ? 'text-neg' : 'text-ink', hint: undefined },
  { label: 'Ingresos', value: formatMoney(summary.value.income), tone: 'text-ink', hint: undefined },
  { label: 'Gastos', value: formatMoney(summary.value.expense), tone: 'text-ink', hint: undefined },
  {
    label: 'Ahorro',
    value: summary.value.income > 0 ? `${summary.value.savingsRate} %` : '—',
    tone: 'text-ink',
    hint: isCurrentMonth.value && hasData.value ? `Previsión a fin de mes: ${formatSigned(projection.value)}` : undefined
  }
]);

const budgetRows = computed(() => {
  const spent = spentByCategory(monthTransactions.value);
  return budgets.budgets
    .map(b => {
      const category = categories.byId(b.categoryId);
      const used = spent.get(b.categoryId) ?? 0;
      return { id: b.id, name: category?.name ?? 'Sin categoría', spent: used, limit: b.limitCents, status: budgetStatus(used, b.limitCents) };
    })
    .sort((a, b) => b.status.percent - a.status.percent);
});

const insight = computed(() => {
  const risky = budgetRows.value.find(r => r.status.tone !== 'good');
  if (risky) {
    return risky.status.tone === 'bad'
      ? `Has superado el presupuesto de ${risky.name} en ${formatMoney(-risky.status.remainingCents)}.`
      : `Llevas el ${risky.status.percent} % del presupuesto de ${risky.name}: te quedan ${formatMoney(risky.status.remainingCents)}.`;
  }
  if (isCurrentMonth.value && hasData.value && summary.value.income > 0 && projection.value < 0) {
    return `Con el ritmo de gasto actual acabarás el mes en ${formatSigned(projection.value)}.`;
  }
  return '';
});

const upcoming = computed(() =>
  recurring.rules
    .filter(r => r.active && r.type === 'expense')
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
    .slice(0, 4)
);

function balanceChart() {
  const lastDay = isCurrentMonth.value ? elapsedDays.value : daysInMonth(month.value);
  const data = balanceSeries(transactions.transactions, month.value, lastDay).map(c => c / 100);
  const accent = cssVar('--accent');
  const muted = cssVar('--muted');
  return {
    type: 'line' as const,
    data: {
      labels: data.map((_, i) => String(i + 1)),
      datasets: [{ data, borderColor: accent, backgroundColor: cssVar('--accent-soft'), fill: true, tension: 0.3, pointRadius: 0, borderWidth: 2 }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx: { parsed: { y: number | null } }) => formatMoney(Math.round((ctx.parsed.y ?? 0) * 100)) } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: muted, maxTicksLimit: 8 } },
        y: { grid: { color: cssVar('--line') }, ticks: { color: muted, callback: (v: string | number) => formatMoney(Number(v) * 100) } }
      }
    }
  };
}

function donutChart() {
  return {
    type: 'doughnut' as const,
    data: {
      labels: byCategory.value.map(c => c.name),
      datasets: [{ data: byCategory.value.map(c => c.cents / 100), backgroundColor: byCategory.value.map(c => categoryColor(c.color)), borderColor: cssVar('--surface'), borderWidth: 2 }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx: { label: string; parsed: number }) => `${ctx.label}: ${formatMoney(Math.round(ctx.parsed * 100))}` } } }
    }
  };
}

function openNew(type: TransactionType) {
  editing.value = null;
  initialType.value = type;
  formOpen.value = true;
}

function edit(transaction: Transaction) {
  editing.value = transaction;
  formOpen.value = true;
}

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
