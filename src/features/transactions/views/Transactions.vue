<template>
  <PageHeader title="Movimientos" :subtitle="`${filtered.length} ${filtered.length === 1 ? 'movimiento' : 'movimientos'}`">
    <ScopeFilter />
    <AppButton variant="secondary" :icon="Upload" @click="importOpen = true">Importar extracto</AppButton>
    <AppButton variant="secondary" :icon="Download" @click="exportCsv">Exportar CSV</AppButton>
    <AppButton :icon="Plus" @click="openNew">Añadir movimiento</AppButton>
  </PageHeader>

  <AppCard class="relative z-20 flex flex-col gap-4">
    <AppField v-model="search" label="Buscar" :icon="Search" placeholder="Descripción" inputmode="search" />
    <div :class="['grid grid-cols-2 gap-3', accounts.active.length > 1 ? 'lg:grid-cols-4' : 'lg:grid-cols-3']">
      <AppSelect v-model="typeFilter" label="Tipo" :options="[{ value: 'all', label: 'Todos' }, { value: 'expense', label: 'Gastos' }, { value: 'income', label: 'Ingresos' }, { value: 'transfer', label: 'Traspasos' }]" />
      <AppSelect v-if="accounts.active.length > 1" v-model="accountFilter" label="Cuenta" :options="[{ value: 'all', label: 'Todas' }, ...accounts.accounts.map(a => ({ value: a.id, label: a.name }))]" />
      <AppSelect v-model="categoryFilter" :class="accounts.active.length > 1 ? 'max-sm:col-span-2' : ''" label="Categoría" :options="[{ value: 'all', label: 'Todas' }, ...categories.categories.map(c => ({ value: c.id, label: c.name }))]" />
      <div class="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
        <span class="text-[13px] font-medium">Mes</span>
        <MonthPicker v-model="month" />
      </div>
    </div>
    <button v-if="filtersActive" type="button" class="-mt-1 min-h-11 self-start text-[13px] font-semibold text-accent hover:underline" @click="clearFilters">Quitar filtros</button>
  </AppCard>

  <AppCard :padded="false">
    <TransactionList v-if="pageItems.length" :items="pageItems" @edit="edit" />
    <EmptyState
      v-else
      :icon="ArrowLeftRight"
      :title="transactions.transactions.length ? 'Nada con estos filtros' : 'Aún no hay movimientos'"
      :text="transactions.transactions.length ? 'Prueba a cambiar el mes o quitar algún filtro.' : 'Añade tu primer gasto o ingreso para empezar.'"
    />

    <div v-if="pageCount > 1" class="flex items-center justify-between border-t border-line px-5 py-3 sm:px-6">
      <AppButton variant="ghost" :disabled="page === 1" @click="page--">Anterior</AppButton>
      <span class="text-sm text-muted">Página {{ page }} de {{ pageCount }}</span>
      <AppButton variant="ghost" :disabled="page === pageCount" @click="page++">Siguiente</AppButton>
    </div>
  </AppCard>

  <TransactionForm v-model="formOpen" :editing="editing" />
  <ImportStatement v-model="importOpen" />

</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ArrowLeftRight, Download, Plus, Search, Upload } from '@lucide/vue';
import AppButton from '@/shared/ui/AppButton.vue';
import { ImportStatement } from '@/features/import';
import ScopeFilter from '../components/ScopeFilter.vue';
import { accountIdOf } from '@/shared/lib/accounts';
import { useAccountStore } from '@/features/accounts';
import { useScope } from '../composables/useScope';
import AppCard from '@/shared/ui/AppCard.vue';
import AppField from '@/shared/ui/AppField.vue';
import AppSelect from '@/shared/ui/AppSelect.vue';
import EmptyState from '@/shared/ui/EmptyState.vue';
import MonthPicker from '@/shared/ui/MonthPicker.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import TransactionForm from '../components/TransactionForm.vue';
import TransactionList from '../components/TransactionList.vue';
import { useCategoryStore } from '@/features/categories';
import { useTransactionStore } from '../store/transactions';
import { currentMonth, monthOf } from '@/shared/lib/dates';
import { download, transactionsToCsv } from '../lib/export';
import type { Transaction } from '@/shared/types/Transaction';

const PAGE_SIZE = 20;

const transactions = useTransactionStore();
const { apply: applyScope } = useScope();
const accounts = useAccountStore();
const categories = useCategoryStore();

const search = ref('');
const typeFilter = ref('all');
const categoryFilter = ref('all');
const accountFilter = ref('all');
const importOpen = ref(false);
const filtersActive = computed(() => !!search.value || typeFilter.value !== 'all' || categoryFilter.value !== 'all' || accountFilter.value !== 'all');
function clearFilters() {
  search.value = '';
  typeFilter.value = categoryFilter.value = accountFilter.value = 'all';
}
const month = ref(currentMonth());
const page = ref(1);

const formOpen = ref(false);
const editing = ref<Transaction | null>(null);

const filtered = computed(() => {
  const query = search.value.trim().toLowerCase();
  return applyScope(transactions.transactions, transactions.transactions.some(t => t.spaceId)).filter(t =>
    monthOf(t.date) === month.value &&
    (typeFilter.value === 'all' || (typeFilter.value === 'transfer' ? !!t.transferId : t.type === typeFilter.value)) &&
    (categoryFilter.value === 'all' || t.categoryId === categoryFilter.value) &&
    (accountFilter.value === 'all' || (!t.cardId && accountIdOf(t, accounts.accounts) === accountFilter.value)) &&
    (!query || t.description.toLowerCase().includes(query))
  );
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)));
const pageItems = computed(() => filtered.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE));

watch([search, typeFilter, categoryFilter, accountFilter, month], () => (page.value = 1));

function openNew() {
  editing.value = null;
  formOpen.value = true;
}

function edit(transaction: Transaction) {
  editing.value = transaction;
  formOpen.value = true;
}

function exportCsv() {
  download(`movimientos-${month.value}.csv`, transactionsToCsv(filtered.value, categories.categories), 'text/csv');
}

</script>
