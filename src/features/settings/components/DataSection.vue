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
import AppButton from '@/shared/ui/AppButton.vue';
import AppCard from '@/shared/ui/AppCard.vue';
import AppModal from '@/shared/ui/AppModal.vue';
import { ImportStatement } from '@/features/import';
import { useAccountStore } from '@/features/accounts';
import { useBudgetStore } from '@/features/budgets';
import { useCategoryRuleStore } from '@/features/categories';
import { useCategoryStore } from '@/features/categories';
import { useDebtStore } from '@/features/debts';
import { useGoalStore } from '@/features/goals';
import { useRecurringStore } from '@/features/recurring';
import { useSpaceStore } from '@/features/spaces';
import { useTransactionStore } from '@/features/transactions';
import { useToast } from '@/shared/composables/useToast';
import { reloadData } from '@/shared/composables/useDataReload';
import { buildBackup, parseBackup } from '@/shared/lib/backup';
import { restoreBackup } from '../lib/restore';
import { wipePersonalData } from '../lib/wipe';
import { getRepositories } from '@/shared/data';
import { today } from '@/shared/lib/dates';
import { errorMessage } from '@/shared/lib/errors';
import { download, transactionsToCsv } from '@/features/transactions';

const categories = useCategoryStore();
const transactions = useTransactionStore();
const budgets = useBudgetStore();
const goals = useGoalStore();
const debts = useDebtStore();
const recurring = useRecurringStore();
const accounts = useAccountStore();
const spaces = useSpaceStore();
const rules = useCategoryRuleStore();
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
      debts: debts.debts,
      accounts: accounts.accounts,
      categoryRules: rules.rules
    }),
    'application/json'
  );
}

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
    await reloadData();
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

    const repos = getRepositories();
    if (!repos) throw new Error('No hay sesión activa');
    const result = await restoreBackup(backup, repos, { spaceIds: new Set(spaces.spaces.map(s => s.id)) });
    await reloadData();

    toast.success(`Importados ${result.transactions} movimientos`);
    const orphans = result.detachedExpenses + result.orphanReimbursements;
    if (orphans > 0) {
      toast.success(`${orphans === 1 ? '1 movimiento venía de un espacio que esta cuenta no tiene' : `${orphans} movimientos venían de espacios que esta cuenta no tiene`}. Los gastos ahora son personales; los reembolsos solo se pueden borrar.`);
    }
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
