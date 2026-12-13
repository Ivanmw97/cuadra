<template>
  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Tus datos</h2>
    <p class="text-sm text-muted">Descarga una copia completa o restáurala en otra cuenta. Al importar se añaden los datos a los que ya tienes.</p>
    <div class="flex flex-wrap gap-2.5">
      <AppButton variant="secondary" :icon="Download" @click="exportBackup">Descargar copia (JSON)</AppButton>
      <AppButton variant="secondary" :icon="FileSpreadsheet" @click="exportCsv">Todos los movimientos (CSV)</AppButton>
      <AppButton variant="secondary" :icon="Upload" :loading="importing" @click="fileInput?.click()">Importar copia</AppButton>
      <AppButton variant="secondary" :icon="Landmark" @click="statementOpen = true">Importar extracto del banco</AppButton>
      <input ref="fileInput" type="file" accept="application/json,.json" class="hidden" @change="importBackup" />
    </div>
  </AppCard>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Borrar todos los datos</h2>
    <p class="text-sm text-muted">Elimina movimientos, presupuestos, categorías, pagos recurrentes, ahorros y deudas. Tu cuenta y tus espacios compartidos no se tocan.</p>
    <div><AppButton variant="danger" :icon="Trash2" @click="openWipe">Borrar todos los datos</AppButton></div>
  </AppCard>

  <ImportStatement v-model="statementOpen" />

  <AppModal v-model="wipeOpen" title="¿Borrar todos tus datos?">
    <p class="text-sm text-muted">Se eliminarán para siempre todos tus movimientos, presupuestos, categorías, pagos recurrentes, ahorros y deudas. No se puede deshacer. Si quieres conservarlos, descarga antes una copia.</p>
    <label class="flex items-start gap-2.5 text-sm">
      <input v-model="wipeConfirmed" type="checkbox" class="mt-0.5 size-4 accent-(--accent)" />
      <span>Estoy seguro: entiendo que se borrarán para siempre y no se podrán recuperar.</span>
    </label>
    <div class="modal-actions">
      <AppButton variant="ghost" @click="wipeOpen = false">Cancelar</AppButton>
      <AppButton variant="danger" :icon="Trash2" :disabled="!wipeConfirmed" :loading="wiping" @click="wipeAll">Borrar todo</AppButton>
    </div>
  </AppModal>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Download, FileSpreadsheet, Landmark, Trash2, Upload } from '@lucide/vue';
import AppButton from '../ui/AppButton.vue';
import AppCard from '../ui/AppCard.vue';
import AppModal from '../ui/AppModal.vue';
import ImportStatement from '../ImportStatement.vue';
import { useBudgetStore } from '../../store/budgets';
import { useCategoryStore } from '../../store/categories';
import { useDebtStore } from '../../store/debts';
import { useGoalStore } from '../../store/goals';
import { useRecurringStore } from '../../store/recurring';
import { useTransactionStore } from '../../store/transactions';
import { useToast } from '../../composables/useToast';
import { useAppData } from '../../composables/useAppData';
import { buildBackup, parseBackup } from '../../lib/backup';
import { wipePersonalData } from '../../lib/wipe';
import { today } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { download, transactionsToCsv } from '../../lib/export';

const categories = useCategoryStore();
const transactions = useTransactionStore();
const budgets = useBudgetStore();
const goals = useGoalStore();
const debts = useDebtStore();
const recurring = useRecurringStore();
const toast = useToast();

const fileInput = ref<HTMLInputElement>();
const importing = ref(false);
const statementOpen = ref(false);

function exportBackup() {
  download(
    `cuadra-copia-${today()}.json`,
    buildBackup({
      categories: categories.categories,
      transactions: transactions.transactions,
      budgets: budgets.budgets,
      recurring: recurring.rules,
      goals: goals.goals,
      debts: debts.debts
    }),
    'application/json'
  );
}

const { loadAll } = useAppData();
const wipeOpen = ref(false);
const wipeConfirmed = ref(false);
const wiping = ref(false);

function openWipe() {
  wipeConfirmed.value = false;
  wipeOpen.value = true;
}

async function wipeAll() {
  wiping.value = true;
  try {
    await wipePersonalData();
    await loadAll();
    wipeOpen.value = false;
    toast.success('Se han borrado todos tus datos');
  } catch (error) {
    toast.error(errorMessage(error) || 'No se pudieron borrar los datos');
  } finally {
    wiping.value = false;
  }
}

async function importBackup(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  importing.value = true;
  try {
    const backup = parseBackup(await file.text());

    // Las categorías se enlazan por nombre y tipo para no duplicar las que ya existen.
    const idMap = new Map<string, string>();
    for (const imported of backup.categories) {
      const existing = categories.categories.find(c => c.type === imported.type && c.name.toLowerCase() === imported.name.toLowerCase());
      const target = existing ?? (await categories.add({ name: imported.name, type: imported.type, color: imported.color }));
      if (target) idMap.set(imported.id, target.id);
    }

    let added = 0;
    for (const t of backup.transactions) {
      const categoryId = idMap.get(t.categoryId);
      if (!categoryId) continue;
      if (await transactions.add({ type: t.type, description: t.description, categoryId, amountCents: t.amountCents, date: t.date })) added++;
    }
    for (const b of backup.budgets) {
      const categoryId = idMap.get(b.categoryId);
      if (categoryId && !budgets.budgets.some(x => x.categoryId === categoryId)) await budgets.add({ categoryId, limitCents: b.limitCents });
    }
    for (const g of backup.goals) await goals.add({ name: g.name, targetCents: g.targetCents, savedCents: g.savedCents, color: g.color });
    for (const d of backup.debts) await debts.add({ name: d.name, kind: d.kind, balanceCents: d.balanceCents, limitCents: d.limitCents, aprPercent: d.aprPercent, minPaymentCents: d.minPaymentCents, dueDay: d.dueDay });

    toast.success(`Importados ${added} movimientos`);
  } catch (error) {
    toast.error(errorMessage(error) || 'No se pudo importar el archivo');
  } finally {
    importing.value = false;
  }
}

function exportCsv() {
  download(`movimientos-${today()}.csv`, transactionsToCsv(transactions.transactions, categories.categories), 'text/csv');
}
</script>
