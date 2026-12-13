<template>
  <PageHeader title="Presupuestos" subtitle="Un límite mensual por categoría. Se repite cada mes.">
    <MonthPicker v-model="month" />
    <AppButton :icon="Plus" :disabled="availableCategories.length === 0" @click="openNew">Nuevo presupuesto</AppButton>
  </PageHeader>

  <AppCard v-if="rows.length" class="grid gap-4 sm:grid-cols-3">
    <div class="flex flex-col"><span class="text-[13px] text-muted">Presupuestado</span><span class="font-display text-2xl font-bold tabular-nums">{{ formatMoney(totalLimit) }}</span></div>
    <div class="flex flex-col"><span class="text-[13px] text-muted">Gastado</span><span class="font-display text-2xl font-bold tabular-nums">{{ formatMoney(totalSpent) }}</span></div>
    <div class="flex flex-col"><span class="text-[13px] text-muted">Disponible</span><span :class="['font-display text-2xl font-bold tabular-nums', totalLimit - totalSpent < 0 ? 'text-neg' : '']">{{ formatSigned(totalLimit - totalSpent) }}</span></div>
  </AppCard>

  <section v-if="rows.length" class="grid gap-4 md:grid-cols-2">
    <AppCard v-for="row in rows" :key="row.id" class="flex flex-col gap-3">
      <div class="flex items-center gap-2">
        <CategoryDot :color="row.color" />
        <h2 class="flex-1 truncate font-semibold">{{ row.name }}</h2>
        <Chip :tone="row.status.tone">{{ row.status.label }}</Chip>
      </div>
      <ProgressBar :percent="row.status.percent" :tone="row.status.tone" :label="`Presupuesto de ${row.name}`" />
      <div class="flex items-center justify-between text-sm">
        <span class="tabular-nums text-muted">{{ formatMoney(row.spent) }} de {{ formatMoney(row.limit) }}</span>
        <span :class="['tabular-nums font-medium', row.status.remainingCents < 0 ? 'text-neg' : '']">
          {{ row.status.remainingCents < 0 ? `Pasado ${formatMoney(-row.status.remainingCents)}` : `Quedan ${formatMoney(row.status.remainingCents)}` }}
        </span>
      </div>
      <div class="flex justify-end gap-1">
        <AppButton variant="ghost" :icon="Pencil" @click="edit(row.budget)">Editar</AppButton>
      </div>
    </AppCard>
  </section>

  <AppCard v-else>
    <EmptyState :icon="Wallet" title="Aún no tienes presupuestos" text="Ponle un límite mensual a categorías como Comida u Ocio y te avisaremos al acercarte.">
      <AppButton :icon="Plus" @click="openNew">Crear el primero</AppButton>
    </EmptyState>
  </AppCard>

  <AppModal v-model="formOpen" :title="editingBudget ? 'Editar presupuesto' : 'Nuevo presupuesto'">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <AppSelect v-if="!editingBudget" v-model="categoryId" label="Categoría" :options="availableCategories.map(c => ({ value: c.id, label: c.name }))" />
      <p v-else class="text-sm font-medium">{{ categories.byId(editingBudget.categoryId)?.name }}</p>
      <AppField v-model="limit" label="Límite mensual (€)" inputmode="decimal" placeholder="0,00" :error="limitError" />
      <div class="flex flex-wrap items-center justify-end gap-2.5">
        <AppButton v-if="editingBudget" variant="danger" :icon="Trash2" class="mr-auto" @click="remove">{{ confirmingDelete ? 'Confirmar borrado' : 'Borrar' }}</AppButton>
        <AppButton variant="ghost" @click="formOpen = false">Cancelar</AppButton>
        <AppButton type="submit">Guardar</AppButton>
      </div>
    </form>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Pencil, Plus, Trash2, Wallet } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppCard from '../components/ui/AppCard.vue';
import AppField from '../components/ui/AppField.vue';
import AppModal from '../components/ui/AppModal.vue';
import AppSelect from '../components/ui/AppSelect.vue';
import CategoryDot from '../components/ui/CategoryDot.vue';
import Chip from '../components/ui/Chip.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import MonthPicker from '../components/ui/MonthPicker.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import ProgressBar from '../components/ui/ProgressBar.vue';
import { useBudgetStore } from '../store/budgets';
import { useCategoryStore } from '../store/categories';
import { useTransactionStore } from '../store/transactions';
import { withoutId } from '../lib/objects';
import { useToast } from '../composables/useToast';
import { budgetStatus } from '../lib/budgets';
import { currentMonth } from '../lib/dates';
import { formatMoney, formatSigned, parseMoney } from '../lib/money';
import { inMonth, spentByCategory } from '../lib/summary';
import type { Budget } from '../types/Budget';

const budgets = useBudgetStore();
const categories = useCategoryStore();
const transactions = useTransactionStore();
const toast = useToast();

const month = ref(currentMonth());
const formOpen = ref(false);
const editingBudget = ref<Budget | null>(null);
const categoryId = ref('');
const limit = ref('');
const limitError = ref('');
const confirmingDelete = ref(false);

const spent = computed(() => spentByCategory(inMonth(transactions.transactions, month.value)));

const rows = computed(() =>
  budgets.budgets
    .map(budget => {
      const category = categories.byId(budget.categoryId);
      const used = spent.value.get(budget.categoryId) ?? 0;
      return { id: budget.id, budget, name: category?.name ?? 'Sin categoría', color: category?.color ?? 4, spent: used, limit: budget.limitCents, status: budgetStatus(used, budget.limitCents) };
    })
    .sort((a, b) => b.status.percent - a.status.percent)
);

const totalLimit = computed(() => rows.value.reduce((sum, r) => sum + r.limit, 0));
const totalSpent = computed(() => rows.value.reduce((sum, r) => sum + r.spent, 0));

const availableCategories = computed(() =>
  categories.ofType('expense').filter(c => !budgets.budgets.some(b => b.categoryId === c.id))
);

function openNew() {
  editingBudget.value = null;
  categoryId.value = availableCategories.value[0]?.id ?? '';
  limit.value = '';
  limitError.value = '';
  confirmingDelete.value = false;
  formOpen.value = true;
}

function edit(budget: Budget) {
  editingBudget.value = budget;
  limit.value = (budget.limitCents / 100).toFixed(2).replace('.', ',');
  limitError.value = '';
  confirmingDelete.value = false;
  formOpen.value = true;
}

async function submit() {
  const cents = parseMoney(limit.value);
  limitError.value = cents && cents > 0 ? '' : 'Escribe un límite mayor que 0.';
  if (limitError.value || !cents) return;

  const ok = editingBudget.value
    ? await budgets.update({ ...editingBudget.value, limitCents: cents })
    : !!(await budgets.add({ categoryId: categoryId.value, limitCents: cents }));

  if (ok) {
    toast.success('Presupuesto guardado');
    formOpen.value = false;
  }
}

async function remove() {
  if (!editingBudget.value) return;
  if (!confirmingDelete.value) {
    confirmingDelete.value = true;
    return;
  }
  const budget = withoutId(editingBudget.value);
  if (await budgets.remove(editingBudget.value.id)) {
    toast.success('Presupuesto borrado', { label: 'Deshacer', run: () => void budgets.add(budget) });
    formOpen.value = false;
  }
}

</script>
