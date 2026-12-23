<template>
  <AppModal v-model="open" title="Importar extracto" wide>
    <div v-if="stage === 'file'" class="flex flex-col gap-4">
      <p class="text-sm text-muted">Sube el extracto que descargas de tu banco, en CSV o Norma 43 (.n43, .txt). Antes de añadir nada podrás revisar cada movimiento.</p>
      <AppSelect v-if="accounts.active.length > 1" v-model="accountId" label="¿De qué cuenta es?" :options="accountOptions" />
      <div>
        <AppButton variant="secondary" :icon="Upload" :loading="reading" @click="fileInput?.click()">Elegir archivo</AppButton>
        <input ref="fileInput" type="file" accept=".csv,.txt,.n43,.cuaderno43,text/csv,text/plain" class="hidden" @change="onFile" />
      </div>
      <p v-if="error" class="text-sm text-neg" role="alert">{{ error }}</p>
    </div>

    <div v-else-if="stage === 'map'" class="flex flex-col gap-4">
      <p class="text-sm text-muted">Indica qué columna es cada dato. Lo hemos intentado adivinar; revísalo.</p>
      <div class="grid gap-3 sm:grid-cols-2">
        <AppSelect v-model="mapDate" label="Fecha" :options="columnOptions(false)" />
        <AppSelect v-model="mapDescription" label="Descripción" :options="columnOptions(false)" />
        <AppSelect v-model="mapAmount" label="Importe (con signo)" :options="columnOptions(true)" />
        <template v-if="mapAmount === '-1'">
          <AppSelect v-model="mapDebit" label="Cargos (salidas)" :options="columnOptions(true)" />
          <AppSelect v-model="mapCredit" label="Abonos (entradas)" :options="columnOptions(true)" />
        </template>
      </div>
      <p class="text-xs text-muted">Se leen {{ mappedRows.length }} movimientos de {{ csvRows.length }} filas.</p>
      <p v-if="error" class="text-sm text-neg" role="alert">{{ error }}</p>
      <div class="modal-actions">
        <AppButton variant="ghost" @click="stage = 'file'">Atrás</AppButton>
        <AppButton :disabled="!mappedRows.length" @click="toReview(mappedRows)">Revisar</AppButton>
      </div>
    </div>

    <div v-else class="flex flex-col gap-4">
      <p class="text-sm text-muted">
        {{ review.length }} movimientos encontrados<template v-if="duplicates"> · {{ duplicates }} parecen ya existir y vienen sin marcar</template>.
        Corrige la categoría que no sea y marca los que quieras añadir.
      </p>
      <div class="flex flex-wrap items-center gap-3">
        <button type="button" class="min-h-11 text-[13px] font-semibold text-accent hover:underline" @click="setAll(true)">Marcar todos</button>
        <button type="button" class="min-h-11 text-[13px] font-semibold text-accent hover:underline" @click="setAll(false)">Quitar todos</button>
        <span class="ml-auto text-sm tabular-nums text-muted">{{ selected.length }} seleccionados · {{ formatSigned(selectedTotal) }}</span>
      </div>

      <ul class="max-h-[46dvh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
        <li v-for="row in review" :key="row.key" :class="['flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2', row.include ? '' : 'opacity-55']">
          <label class="flex min-h-11 items-center gap-3">
            <input v-model="row.include" type="checkbox" class="size-4 accent-(--accent)" :aria-label="`Añadir ${row.description}`" />
          </label>
          <span class="flex min-w-0 flex-1 basis-48 flex-col">
            <span class="truncate text-sm font-medium">{{ row.description }}</span>
            <span class="text-xs text-muted">{{ shortDate(row.date) }}<template v-if="row.duplicate"> · posible duplicado</template></span>
          </span>
          <select v-model="row.categoryId" class="min-h-10 rounded-lg border border-line bg-bg px-2 text-[13px] text-ink" :aria-label="`Categoría de ${row.description}`" @change="row.touched = true">
            <option v-for="category in categories.ofType(row.amountCents < 0 ? 'expense' : 'income')" :key="category.id" :value="category.id">{{ category.name }}</option>
          </select>
          <span :class="['w-24 text-right text-sm font-semibold tabular-nums', row.amountCents > 0 ? 'text-accent' : '']">{{ formatSigned(row.amountCents) }}</span>
        </li>
      </ul>

      <label class="flex items-start gap-2.5 text-sm">
        <input v-model="remember" type="checkbox" class="mt-0.5 size-4 accent-(--accent)" />
        <span>Recordar las categorías que he corregido para los próximos extractos.</span>
      </label>

      <div class="modal-actions">
        <AppButton variant="ghost" @click="stage = 'file'">Atrás</AppButton>
        <AppButton :disabled="!selected.length" :loading="saving" @click="confirm">{{ saving ? `Añadiendo ${done} de ${selected.length}` : `Añadir ${selected.length}` }}</AppButton>
      </div>
    </div>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { Upload } from '@lucide/vue';
import AppButton from '@/shared/ui/AppButton.vue';
import AppModal from '@/shared/ui/AppModal.vue';
import AppSelect from '@/shared/ui/AppSelect.vue';
import { useAccountStore } from '../../../store/accounts';
import { useCategoryRuleStore } from '@/features/categories';
import { useCategoryStore } from '@/features/categories';
import { useTransactionStore } from '../../../store/transactions';
import { useToast } from '@/shared/composables/useToast';
import { accountIdOf } from '@/shared/lib/accounts';
import { shortDate } from '@/shared/lib/dates';
import { formatSigned } from '@/shared/lib/money';
import { categoryFor, csvToRows, guessMapping, isDuplicate, looksLikeN43, normalizeText, parseCsv, parseN43, suggestPattern, type ImportedRow } from '../lib/statementImport';

const open = defineModel<boolean>({ default: false });

const accounts = useAccountStore();
const categories = useCategoryStore();
const ruleStore = useCategoryRuleStore();
const transactions = useTransactionStore();
const toast = useToast();

type Stage = 'file' | 'map' | 'review';
interface ReviewRow extends ImportedRow {
  key: number;
  include: boolean;
  categoryId: string;
  duplicate: boolean;
  touched: boolean;
}

const stage = ref<Stage>('file');
const fileInput = ref<HTMLInputElement>();
const reading = ref(false);
const saving = ref(false);
const done = ref(0);
const error = ref('');
const accountId = ref('');
const remember = ref(true);
const accountOptions = computed(() => accounts.active.map(a => ({ value: a.id, label: a.name })));

const headers = ref<string[]>([]);
const csvRows = ref<string[][]>([]);
const mapDate = ref('-1');
const mapDescription = ref('-1');
const mapAmount = ref('-1');
const mapDebit = ref('-1');
const mapCredit = ref('-1');
const review = reactive<ReviewRow[]>([]);

const columnOptions = (optional: boolean) => [
  { value: '-1', label: optional ? 'Ninguna' : 'Elige una columna' },
  ...headers.value.map((h, index) => ({ value: String(index), label: h || `Columna ${index + 1}` }))
];

const mappedRows = computed(() =>
  csvToRows(csvRows.value, { date: Number(mapDate.value), description: Number(mapDescription.value), amount: Number(mapAmount.value), debit: Number(mapDebit.value), credit: Number(mapCredit.value) })
);
const selected = computed(() => review.filter(r => r.include));
const selectedTotal = computed(() => selected.value.reduce((sum, r) => sum + r.amountCents, 0));
const duplicates = computed(() => review.filter(r => r.duplicate).length);

watch(open, isOpen => {
  if (!isOpen) return;
  stage.value = 'file';
  error.value = '';
  review.splice(0);
  accountId.value = accounts.mainId;
});

async function onFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  error.value = '';
  reading.value = true;
  try {
    const text = await file.text();
    if (looksLikeN43(text)) {
      toReview(parseN43(text));
      return;
    }
    const rows = parseCsv(text);
    if (rows.length < 2) throw new Error('empty');
    headers.value = rows[0];
    csvRows.value = rows.slice(1);
    const guess = guessMapping(rows[0]);
    mapDate.value = String(guess.date);
    mapDescription.value = String(guess.description);
    mapAmount.value = String(guess.amount);
    mapDebit.value = String(guess.debit);
    mapCredit.value = String(guess.credit);
    stage.value = 'map';
  } catch {
    error.value = 'No se ha podido leer ese archivo. Comprueba que es un CSV o un extracto en Norma 43.';
  } finally {
    reading.value = false;
  }
}

function fallbackCategory(type: 'expense' | 'income') {
  const list = categories.ofType(type);
  return (list.find(c => normalizeText(c.name).startsWith('otros')) ?? list[0])?.id ?? '';
}

function toReview(rows: ImportedRow[]) {
  if (!rows.length) {
    error.value = 'No se ha encontrado ningún movimiento en el archivo.';
    return;
  }
  const own = transactions.transactions.filter(t => !t.cardId && accountIdOf(t, accounts.accounts) === accountId.value);
  review.splice(0, review.length, ...rows.map((row, key) => {
    const type = row.amountCents < 0 ? 'expense' : 'income';
    const duplicate = isDuplicate(row, own);
    return {
      ...row,
      key,
      include: !duplicate,
      duplicate,
      touched: false,
      categoryId: categoryFor(row.description, type, ruleStore.rules, categories.categories, transactions.transactions) || fallbackCategory(type)
    };
  }));
  error.value = '';
  stage.value = 'review';
}

const setAll = (value: boolean) => review.forEach(r => (r.include = value));

async function confirm() {
  saving.value = true;
  done.value = 0;
  const extra = accountId.value && accountId.value !== accounts.mainId ? { accountId: accountId.value } : {};
  let added = 0;
  for (const row of selected.value) {
    const created = await transactions.add({
      type: row.amountCents < 0 ? 'expense' : 'income',
      description: row.description,
      categoryId: row.categoryId,
      amountCents: Math.abs(row.amountCents),
      date: row.date,
      ...extra
    });
    if (created) added++;
    done.value++;
  }

  if (remember.value) {
    for (const row of review.filter(r => r.touched && r.include)) {
      const pattern = suggestPattern(row.description);
      if (!pattern) continue;
      const existing = ruleStore.rules.find(r => normalizeText(r.pattern) === pattern);
      if (existing?.categoryId === row.categoryId) continue;
      if (existing) await ruleStore.update({ ...existing, categoryId: row.categoryId });
      else await ruleStore.add({ pattern, categoryId: row.categoryId });
    }
  }
  saving.value = false;
  toast.success(added === 1 ? 'Se ha añadido 1 movimiento' : `Se han añadido ${added} movimientos`);
  open.value = false;
}
</script>
