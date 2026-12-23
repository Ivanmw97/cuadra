<template>
  <AppModal v-model="open" :title="editing ? 'Editar movimiento' : 'Nuevo movimiento'">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <p v-if="editing?.transferId" class="rounded-xl bg-hover px-4 py-3 text-sm text-muted">
        Este movimiento es un traspaso de una tarjeta a tu cuenta, así que existe en las dos. Para cambiarlo, bórralo y créalo de nuevo; se borran los dos a la vez.
      </p>
      <p v-else-if="editing?.loanOf" class="rounded-xl bg-hover px-4 py-3 text-sm text-muted">
        Este movimiento es el dinero de un préstamo al entrar en tu cuenta. Para cambiarlo, bórralo y créalo de nuevo.
      </p>
      <p v-else-if="editing?.spaceId" class="rounded-xl bg-hover px-4 py-3 text-sm text-muted">
        {{ editing.spaceExpenseId ? 'Este gasto es de un espacio compartido. Para cambiarlo, edítalo allí; se actualiza aquí. Si lo borras aquí, solo se quita de tu cuenta.' : 'Este movimiento viene de saldar un espacio compartido. Para cambiarlo, bórralo y créalo de nuevo.' }}
      </p>
      <template v-else>
        <Segmented v-model="kind" label="Tipo de movimiento" :options="kindOptions" />

        <AppField v-model="amount" label="Importe (€)" inputmode="decimal" placeholder="0,00" :error="errors.amount" />
        <AppField v-model="description" label="Descripción" :placeholder="transfer ? 'Opcional' : 'Ej. Compra semanal'" :error="errors.description" />

        <AppSelect v-if="transfer" v-model="fromCard" label="Sacar de la tarjeta" :options="cardOptions" />
        <AppSelect v-else-if="type === 'expense' && cards.length && !editing?.statementOf" v-model="payWith" label="Pagar con" :options="payOptions" />
        <AppSelect v-if="showAccount" v-model="accountId" :label="transfer ? 'Entra en la cuenta' : type === 'income' ? 'Ingresar en' : 'Pagar desde'" :options="accountOptions" />
        <PaymentFromMember v-if="canReceive" v-model:space="paySpace" v-model:person="payPerson" />
        <template v-if="canShare">
          <AppSelect v-model="shareWith" label="Compartir con un espacio" :options="shareOptions" />
          <p v-if="shareWith" class="-mt-2 text-xs text-muted">Se apunta el importe entero en lo que elijas y en el espacio como pagado por ti, repartido a partes iguales entre todos. Podrás cambiar el reparto desde el espacio.</p>
        </template>
        <p v-if="transfer" class="-mt-2 text-xs text-muted">Entra en tu cuenta y sube lo que debes en la tarjeta. No cuenta como ingreso ni como gasto.</p>

        <div class="grid gap-4 sm:grid-cols-2">
          <AppSelect v-if="!transfer && !isPayment" v-model="categoryId" label="Categoría" :options="categoryOptions" />
          <AppField v-model="date" label="Fecha" type="date" :error="errors.date" />
        </div>
      </template>

      <div class="modal-actions">
        <AppButton v-if="editing" variant="danger" :icon="Trash2" class="mr-auto" @click="remove">
          {{ confirmingDelete ? 'Confirmar borrado' : 'Borrar' }}
        </AppButton>
        <AppButton variant="ghost" @click="open = false">Cancelar</AppButton>
        <AppButton v-if="!editing?.transferId && !editing?.loanOf && !editing?.spaceId" type="submit" :loading="saving">{{ editing ? 'Guardar' : 'Añadir' }}</AppButton>
      </div>
    </form>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { Trash2 } from '@lucide/vue';
import AppButton from '@/shared/ui/AppButton.vue';
import AppField from '@/shared/ui/AppField.vue';
import AppModal from '@/shared/ui/AppModal.vue';
import AppSelect from '@/shared/ui/AppSelect.vue';
import PaymentFromMember from './PaymentFromMember.vue';
import Segmented from '@/shared/ui/Segmented.vue';
import { useAccountChoice } from '../composables/useAccountChoice';
import { useCategoryStore } from '../store/categories';
import { ACCOUNT, usePayWith } from '../composables/usePayWith';
import { useSharedRecord } from '../composables/useSharedRecord';
import { useSpaceStore } from '../store/spaces';
import { useTransactionStore } from '../store/transactions';
import { useUserStore } from '@/shared/session/user';
import { withoutId } from '@/shared/lib/objects';
import { useToast } from '@/shared/composables/useToast';
import { parseMoney } from '@/shared/lib/money';
import { today } from '@/shared/lib/dates';
import type { Transaction, TransactionType } from '@/shared/types/Transaction';

const open = defineModel<boolean>({ default: false });
const props = defineProps<{ editing?: Transaction | null; initialType?: TransactionType }>();

const categories = useCategoryStore();
const transactions = useTransactionStore();
const toast = useToast();

const { cards, options: payOptions, cardIdOf } = usePayWith();
const payWith = ref(ACCOUNT);
const { accountId, options: accountOptions, visible: accountsVisible, reset: resetAccount, remember: rememberAccount, payload: accountPayload } = useAccountChoice();
const showAccount = computed(() => accountsVisible.value && !isPayment.value && !props.editing?.statementOf && (transfer.value || type.value === 'income' || payWith.value === ACCOUNT));
const type = ref<TransactionType>('expense');
const transfer = ref(false);
const fromCard = ref('');
const cardOptions = computed(() => cards.value.map(c => ({ value: c.id, label: c.name })));
const kindOptions = computed(() => [
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Ingreso' },
  ...(cards.value.length && !props.editing ? [{ value: 'transfer', label: 'Traspaso' }] : [])
]);
const kind = computed({
  get: () => (transfer.value ? 'transfer' : type.value),
  set: (value: string) => {
    transfer.value = value === 'transfer';
    if (!transfer.value) type.value = value as TransactionType;
  }
});
const spaces = useSpaceStore();
const userStore = useUserStore();
const shared = useSharedRecord();
const shareWith = ref('');
const paySpace = ref('');
const payPerson = ref('');
const canReceive = computed(() => type.value === 'income' && !transfer.value && !props.editing && spaces.spaces.length > 0);
const isPayment = computed(() => canReceive.value && !!paySpace.value && !!payPerson.value);
const shareOptions = computed(() => [{ value: '', label: 'Ninguno, solo mío' }, ...spaces.spaces.map(s => ({ value: s.id, label: s.name }))]);
const canShare = computed(() => {
  const t = props.editing;
  const free = !t || (!t.spaceId && !t.transferId && !t.loanOf && !t.statementOf);
  return type.value === 'expense' && !transfer.value && free && spaces.spaces.length > 0;
});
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
  transfer.value = false;
  shareWith.value = '';
  paySpace.value = payPerson.value = '';
  fromCard.value = cards.value[0]?.id ?? '';
  type.value = t?.type ?? props.initialType ?? 'expense';
  amount.value = t ? (t.amountCents / 100).toFixed(2).replace('.', ',') : '';
  description.value = t?.description ?? '';
  date.value = t?.date ?? today();
  categoryId.value = t?.categoryId ?? categoryOptions.value[0]?.value ?? '';
  payWith.value = t?.cardId ?? ACCOUNT;
  resetAccount(t?.accountId);
});

async function remove() {
  if (!props.editing) return;
  if (!confirmingDelete.value) {
    confirmingDelete.value = true;
    return;
  }
  const target = props.editing;
  const removed = target.transferId ? transactions.transactions.filter(t => t.transferId === target.transferId) : [target];
  if (await transactions.remove(target.id)) {
    // Los movimientos enlazados a un espacio no se restauran: perderían su vínculo.
    const restorable = !removed.some(t => t.spaceId || t.spaceExpenseId);
    toast.success('Movimiento borrado', restorable ? { label: 'Deshacer', run: () => void restore(removed) } : undefined);
    open.value = false;
  }
}

async function restore(items: Transaction[]) {
  for (const item of items) await transactions.add(withoutId(item));
}

async function submitTransfer(cents: number) {
  const card = cards.value.find(c => c.id === fromCard.value);
  if (!card) return;
  saving.value = true;
  const transferId = crypto.randomUUID();
  const label = description.value.trim();
  const income = await categories.ensure('Traspasos', 'income', 4);
  const expense = await categories.ensure('Traspasos', 'expense', 4);
  const toAccount = income && (await transactions.add({ type: 'income', description: label || `Traspaso desde ${card.name}`, categoryId: income.id, amountCents: cents, date: date.value, transferId, ...accountPayload() }));
  const onCard = expense && toAccount && (await transactions.add({ type: 'expense', description: label || 'Traspaso a tu cuenta', categoryId: expense.id, amountCents: cents, date: date.value, cardId: card.id, transferId }));
  saving.value = false;
  if (onCard) {
    rememberAccount();
    toast.success('Traspaso añadido');
    open.value = false;
  } else if (toAccount) {
    await transactions.remove(toAccount.id);
  }
}

async function submit() {
  const cents = parseMoney(amount.value);
  errors.amount = cents && cents > 0 ? '' : 'Escribe un importe mayor que 0.';
  errors.description = description.value.trim() || transfer.value || isPayment.value ? '' : 'Añade una descripción.';
  errors.date = date.value ? '' : 'Elige una fecha.';
  if (errors.amount || errors.description || errors.date || !cents) return;

  if (transfer.value) {
    await submitTransfer(cents);
    return;
  }

  if (isPayment.value && userStore.user) {
    const space = spaces.byId(paySpace.value);
    if (!space) return;
    saving.value = true;
    const added = await shared.addIncomingPayment(space, userStore.user.id, payPerson.value, cents, date.value);
    saving.value = false;
    if (added) {
      toast.success('Pago añadido');
      open.value = false;
    }
    return;
  }

  const data = {
    type: type.value,
    description: description.value.trim(),
    categoryId: categoryId.value,
    amountCents: cents,
    date: date.value,
    ...(type.value === 'expense' && !props.editing?.statementOf ? cardIdOf(payWith.value) : {})
  };
  const usesAccount = showAccount.value;
  // Al volver a "Mi cuenta" se quita la tarjeta del movimiento.
  const base: Partial<Transaction> = { ...props.editing };
  if (data.type === 'income' || payWith.value === ACCOUNT) delete base.cardId;
  if (usesAccount) {
    delete base.accountId;
    Object.assign(data, accountPayload());
  }

  saving.value = true;
  let ok: boolean;
  const space = canShare.value ? spaces.spaces.find(s => s.id === shareWith.value) : undefined;
  if (space && userStore.user && props.editing) {
    ok = await shared.linkExisting(space, userStore.user.id, { ...(base as Transaction), ...data });
  } else if (space && userStore.user) {
    ok = await shared.addShared(space, userStore.user.id, data);
  } else {
    ok = props.editing ? await transactions.update({ ...(base as Transaction), ...data }) : !!(await transactions.add(data));
  }
  saving.value = false;

  if (ok) {
    if (usesAccount) rememberAccount();
    toast.success(props.editing ? 'Movimiento actualizado' : 'Movimiento añadido');
    open.value = false;
  }
}
</script>
