<template>
  <PageHeader title="Estadísticas" subtitle="Cómo evolucionan tus ingresos y gastos.">
    <AppSelect v-if="accounts.active.length > 1" v-model="accountView" label="Cuenta" hide-label :options="accountOptions" />
    <ScopeFilter />
    <Segmented v-model="range" label="Periodo" :options="[{ value: '3', label: '3 meses' }, { value: '6', label: '6 meses' }, { value: '12', label: '12 meses' }]" />
  </PageHeader>

  <section class="grid gap-4 sm:grid-cols-3" aria-label="Totales del periodo">
    <AppCard class="flex flex-col"><span class="text-[13px] text-muted">Ingresos</span><span class="font-display text-2xl font-bold tabular-nums">{{ formatMoney(periodTotals.income) }}</span></AppCard>
    <AppCard class="flex flex-col"><span class="text-[13px] text-muted">Gastos</span><span class="font-display text-2xl font-bold tabular-nums">{{ formatMoney(periodTotals.expense) }}</span></AppCard>
    <AppCard class="flex flex-col"><span class="text-[13px] text-muted">Media mensual de gasto</span><span class="font-display text-2xl font-bold tabular-nums">{{ formatMoney(Math.round(periodTotals.expense / Math.max(points.filter(p => p.expense > 0).length, 1))) }}</span></AppCard>
  </section>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Ingresos y gastos por mes</h2>
    <ChartCanvas :build="barChart" label="Ingresos y gastos por mes" :height="280" />
  </AppCard>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Gasto por categoría</h2>
    <ul v-if="categoryRows.length" class="flex flex-col gap-3">
      <li v-for="row in categoryRows" :key="row.categoryId" class="flex flex-col gap-1.5">
        <div class="flex items-center gap-2 text-sm">
          <CategoryDot :color="row.color" />
          <span class="flex-1 truncate">{{ row.name }}</span>
          <span class="tabular-nums text-muted">{{ Math.round((row.cents / periodTotals.expense) * 100) }} %</span>
          <span class="w-24 text-right tabular-nums font-medium">{{ formatMoney(row.cents) }}</span>
        </div>
        <ProgressBar :percent="(row.cents / categoryRows[0].cents) * 100" :label="`Peso de ${row.name}`" />
      </li>
    </ul>
    <p v-else class="text-sm text-muted">Sin gastos en este periodo.</p>
  </AppCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import AppCard from '@/shared/ui/AppCard.vue';
import CategoryDot from '@/shared/ui/CategoryDot.vue';
import ChartCanvas from '@/shared/ui/ChartCanvas.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import ProgressBar from '@/shared/ui/ProgressBar.vue';
import Segmented from '@/shared/ui/Segmented.vue';
import { ScopeFilter } from '@/features/transactions';
import { useScope } from '@/features/transactions';
import { useCategoryStore } from '@/features/categories';
import AppSelect from '@/shared/ui/AppSelect.vue';
import { useAccountStore } from '@/features/accounts';
import { useAccountView } from '@/features/accounts';
import { useTransactionStore } from '@/features/transactions';
import { cssVar } from '@/shared/lib/chartTheme';
import { currentMonth, monthLabel, monthOf, shiftMonth } from '@/shared/lib/dates';
import { formatMoney } from '@/shared/lib/money';
import { expensesByCategory, monthlyTotals } from '@/shared/lib/summary';

const transactions = useTransactionStore();
const { apply: applyScope } = useScope();
const accounts = useAccountStore();
const { view: accountView, options: accountOptions, filter: filterAccount } = useAccountView();
const scopedTransactions = computed(() => applyScope(filterAccount(transactions.transactions), transactions.transactions.some(t => t.spaceId)));
const categories = useCategoryStore();

const range = ref('6');

const months = computed(() => {
  const count = Number(range.value);
  return Array.from({ length: count }, (_, i) => shiftMonth(currentMonth(), i - count + 1));
});

const points = computed(() => monthlyTotals(scopedTransactions.value, months.value));

const periodTotals = computed(() => ({
  income: points.value.reduce((sum, p) => sum + p.income, 0),
  expense: points.value.reduce((sum, p) => sum + p.expense, 0)
}));

const categoryRows = computed(() =>
  expensesByCategory(scopedTransactions.value.filter(t => months.value.includes(monthOf(t.date))), categories.categories)
);

// Con los céntimos en cada marca del eje, en un móvil el eje se come la mitad del gráfico.
const narrow = () => !!window.matchMedia?.('(max-width: 767px)').matches;

function barChart() {
  const muted = cssVar('--muted');
  const money = (value: number | null) => formatMoney(Math.round((value ?? 0) * 100));
  return {
    type: 'bar' as const,
    data: {
      labels: months.value.map(m => monthLabel(m).split(' ')[0]),
      datasets: [
        { label: 'Ingresos', data: points.value.map(p => p.income / 100), backgroundColor: cssVar('--accent'), borderRadius: 4 },
        { label: 'Gastos', data: points.value.map(p => p.expense / 100), backgroundColor: cssVar('--cat-3'), borderRadius: 4 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: true, labels: { color: muted } },
        tooltip: { callbacks: { label: (ctx: { dataset: { label?: string }; parsed: { y: number | null } }) => `${ctx.dataset.label}: ${money(ctx.parsed.y)}` } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: muted } },
        y: { grid: { color: cssVar('--line') }, ticks: { color: muted, callback: (v: string | number) => (narrow() ? `${Math.round(Number(v)).toLocaleString('es-ES')} €` : formatMoney(Number(v) * 100)) } }
      }
    }
  };
}
</script>
