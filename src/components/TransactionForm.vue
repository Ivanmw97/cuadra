<template>
  <AppModal v-model="open" :title="editing ? 'Editar movimiento' : 'Nuevo movimiento'">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <Segmented v-model="type" label="Tipo de movimiento" :options="[{ value: 'expense', label: 'Gasto' }, { value: 'income', label: 'Ingreso' }]" />

      <AppField v-model="amount" label="Importe (€)" inputmode="decimal" placeholder="0,00" :error="errors.amount" />
      <AppField v-model="description" label="Descripción" placeholder="Ej. Compra semanal" :error="errors.description" />

      <AppSelect v-if="type === 'expense' && cards.length && !editing?.statementOf" v-model="payWith" label="Pagar con" :options="payOptions" />

      <div class="grid gap-4 sm:grid-cols-2">
        <AppSelect v-model="categoryId" label="Categoría" :options="categoryOptions" />
        <AppField v-model="date" label="Fecha" type="date" :error="errors.date" />
      </div>

      <div class="flex flex-wrap items-center justify-end gap-2.5">
        <AppButton v-if="editing" variant="danger" :icon="Trash2" class="mr-auto" @click="remove">
          {{ confirmingDelete ? 'Confirmar borrado' : 'Borrar' }}
        </AppButton>
        <AppButton variant="ghost" @click="open = false">Cancelar</AppButton>
        <AppButton type="submit" :loading="saving">{{ editing ? 'Guardar' : 'Añadir' }}</AppButton>
      </div>
    </form>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { Trash2 } from '@lucide/vue';
import AppButton from './ui/AppButton.vue';
import AppField from './ui/AppField.vue';
import AppModal from './ui/AppModal.vue';
import AppSelect from './ui/AppSelect.vue';
import Segmented from './ui/Segmented.vue';
import { useCategoryStore } from '../store/categories';
import { ACCOUNT, usePayWith } from '../composables/usePayWith';
import { useTransactionStore } from '../store/transactions';
import { useToast } from '../composables/useToast';
import { parseMoney } from '../lib/money';
import { today } from '../lib/dates';
import type { Transaction, TransactionType } from '../types/Transaction';

const open = defineModel<boolean>({ default: false });
const props = defineProps<{ editing?: Transaction | null; initialType?: TransactionType }>();

const categories = useCategoryStore();
const transactions = useTransactionStore();
const toast = useToast();

const { cards, options: payOptions, cardIdOf } = usePayWith();
const payWith = ref(ACCOUNT);
const type = ref<TransactionType>('expense');
const amount = ref('');
const description = ref('');
const categoryId = ref('');
const date = ref(today());
const saving = ref(false);
const confirmingDelete = ref(false);
const errors = reactive({ amount: '', description: '', date: '' });

const categoryOptions = computed(() => categories.ofType(type.value).map(c => ({ value: c.id, label: c.name })));

watch(type, () => {
  if (!categoryOptions.value.some(o => o.value === categoryId.value)) categoryId.value = categoryOptions.value[0]?.value ?? '';
});

watch(open, isOpen => {
  if (!isOpen) return;
  confirmingDelete.value = false;
  Object.assign(errors, { amount: '', description: '', date: '' });
  const t = props.editing;
  type.value = t?.type ?? props.initialType ?? 'expense';
  amount.value = t ? (t.amountCents / 100).toFixed(2).replace('.', ',') : '';
  description.value = t?.description ?? '';
  date.value = t?.date ?? today();
  categoryId.value = t?.categoryId ?? categoryOptions.value[0]?.value ?? '';
  payWith.value = t?.cardId ?? ACCOUNT;
});

async function remove() {
  if (!props.editing) return;
  if (!confirmingDelete.value) {
    confirmingDelete.value = true;
    return;
  }
  if (await transactions.remove(props.editing.id)) {
    toast.success('Movimiento borrado');
    open.value = false;
  }
}

async function submit() {
  const cents = parseMoney(amount.value);
  errors.amount = cents && cents > 0 ? '' : 'Escribe un importe mayor que 0.';
  errors.description = description.value.trim() ? '' : 'Añade una descripción.';
  errors.date = date.value ? '' : 'Elige una fecha.';
  if (errors.amount || errors.description || errors.date || !cents) return;

  const data = {
    type: type.value,
    description: description.value.trim(),
    categoryId: categoryId.value,
    amountCents: cents,
    date: date.value,
    ...(type.value === 'expense' && !props.editing?.statementOf ? cardIdOf(payWith.value) : {})
  };
  // Al volver a "Mi cuenta" se quita la tarjeta del movimiento.
  const base: Partial<Transaction> = { ...props.editing };
  if (data.type === 'income' || payWith.value === ACCOUNT) delete base.cardId;

  saving.value = true;
  const ok = props.editing
    ? await transactions.update({ ...(base as Transaction), ...data })
    : !!(await transactions.add(data));
  saving.value = false;

  if (ok) {
    toast.success(props.editing ? 'Movimiento actualizado' : 'Movimiento añadido');
    open.value = false;
  }
}
</script>
