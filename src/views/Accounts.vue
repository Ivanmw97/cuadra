<template>
  <PageHeader title="Cuentas" :subtitle="`${accounts.active.length} ${accounts.active.length === 1 ? 'cuenta' : 'cuentas'} · ${formatMoney(total)} en total`">
    <AppButton v-if="accounts.active.length > 1" variant="secondary" :icon="ArrowLeftRight" @click="openMove">Traspasar</AppButton>
    <AppButton :icon="Plus" @click="openNew">Nueva cuenta</AppButton>
  </PageHeader>

  <section v-if="accounts.accounts.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Tus cuentas">
    <button
      v-for="account in visibleAccounts"
      :key="account.id"
      type="button"
      :class="['flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 text-left transition hover:bg-hover', account.archived ? 'opacity-60' : '']"
      @click="openEdit(account)"
    >
      <span class="flex items-center gap-3">
        <IconBadge :icon="account.icon ?? defaultIcon(account.kind)" :color="account.color" />
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="truncate font-semibold">{{ account.name }}</span>
          <span class="truncate text-xs text-muted">{{ account.bank ? `${account.bank} · ` : '' }}{{ kindLabel(account.kind) }}</span>
        </span>
        <Chip v-if="account.main" tone="good">Principal</Chip>
        <Chip v-else-if="account.archived" tone="neutral">Archivada</Chip>
      </span>
      <span :class="['font-display text-2xl font-bold tabular-nums', balanceOf(account) < 0 ? 'text-neg' : '']">{{ formatMoney(balanceOf(account)) }}</span>
    </button>
  </section>

  <AppCard v-if="archivedCount" class="flex items-center justify-between gap-3">
    <span class="text-sm text-muted">{{ archivedCount }} {{ archivedCount === 1 ? 'cuenta archivada' : 'cuentas archivadas' }}</span>
    <AppButton variant="ghost" @click="showArchived = !showArchived">{{ showArchived ? 'Ocultarlas' : 'Mostrarlas' }}</AppButton>
  </AppCard>

  <AppModal v-model="formOpen" :title="editing ? 'Editar cuenta' : 'Nueva cuenta'">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="save">
      <AppField v-model="name" label="Nombre" placeholder="Ej. Cuenta de ahorro" :error="errors.name" />
      <AppSelect v-model="kind" label="Tipo" :options="ACCOUNT_KINDS.map(k => ({ value: k.value, label: k.label }))" />
      <template v-if="kind !== 'cash'">
        <AppSelect v-model="bankChoice" label="Banco" :options="[{ value: '', label: 'Sin banco' }, ...LENDER_OPTIONS]" />
        <AppField v-if="bankChoice === OTHER_LENDER" v-model="bankOther" label="¿Qué banco?" placeholder="Nombre del banco" :error="errors.bank" />
      </template>
      <AppField v-model="balance" :label="editing ? 'Saldo actual (€)' : 'Saldo inicial (€)'" inputmode="decimal" placeholder="0,00" :error="errors.balance" :hint="editing ? 'Si no cuadra con tu banco, cámbialo y se ajusta el saldo inicial.' : undefined" />
      <fieldset class="flex flex-col gap-2">
        <legend class="text-[13px] font-medium text-ink">Color</legend>
        <div class="flex flex-wrap gap-3.5 p-2">
          <button
            v-for="index in 8"
            :key="index"
            type="button"
            :aria-pressed="color === index - 1"
            :aria-label="`Color ${index}`"
            :class="['size-9 rounded-full ring-2 ring-offset-2 ring-offset-surface transition', color === index - 1 ? 'ring-ink' : 'ring-transparent hover:ring-line']"
            :style="{ background: `var(--cat-${index - 1})` }"
            @click="color = index - 1"
          />
        </div>
      </fieldset>
      <IconPicker v-model="icon" />
      <label v-if="editing && !editing.main" class="flex items-start gap-2.5 text-sm">
        <input v-model="makeMain" type="checkbox" class="mt-0.5 size-4 accent-(--accent)" />
        <span>Es mi cuenta principal (la que se usa si no eliges otra).</span>
      </label>
      <div v-if="confirmingDelete && editing" class="flex flex-col gap-3 rounded-xl bg-hover p-3.5">
        <p class="text-sm">{{ usage ? 'Esta cuenta tiene movimientos. Elige a qué cuenta pasan; no se borra ninguno.' : 'Se borrará la cuenta. No tiene movimientos.' }}</p>
        <AppSelect v-if="usage" v-model="moveTo" label="Pasar sus movimientos a" :options="otherOptions" />
        <p v-if="editing.initialCents" class="text-xs text-muted">El saldo con el que empezó ({{ formatMoney(editing.initialCents) }}) deja de contar en el total.</p>
        <p v-if="editing.main" class="text-xs text-muted">Era la principal: la cuenta elegida pasará a serlo.</p>
      </div>
      <div class="flex flex-wrap items-center justify-end gap-2.5">
        <AppButton v-if="editing && !editing.main" variant="ghost" @click="toggleArchive">{{ editing.archived ? 'Reactivar' : 'Archivar' }}</AppButton>
        <AppButton v-if="editing && accounts.accounts.length > 1" variant="danger" :icon="Trash2" class="mr-auto" @click="remove">{{ confirmingDelete ? 'Confirmar borrado' : 'Borrar' }}</AppButton>
        <AppButton variant="ghost" @click="formOpen = false">Cancelar</AppButton>
        <AppButton type="submit" :loading="saving">Guardar</AppButton>
      </div>
    </form>
  </AppModal>

  <AppModal v-model="moveOpen" title="Traspasar dinero">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submitMove">
      <div class="grid gap-4 sm:grid-cols-2">
        <AppSelect v-model="from" label="Desde" :options="accountOptions" />
        <AppSelect v-model="to" label="A" :options="accountOptions" />
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <AppField v-model="moveAmount" label="Importe (€)" inputmode="decimal" placeholder="0,00" :error="errors.move" />
        <AppField v-model="moveDate" label="Fecha" type="date" />
      </div>
      <p class="text-xs text-muted">No cuenta como ingreso ni como gasto: solo mueve el dinero de una cuenta a otra.</p>
      <div class="flex justify-end gap-2.5">
        <AppButton variant="ghost" @click="moveOpen = false">Cancelar</AppButton>
        <AppButton type="submit" :loading="saving">Traspasar</AppButton>
      </div>
    </form>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { ArrowLeftRight, Plus, Trash2 } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppCard from '../components/ui/AppCard.vue';
import AppField from '../components/ui/AppField.vue';
import AppModal from '../components/ui/AppModal.vue';
import AppSelect from '../components/ui/AppSelect.vue';
import Chip from '../components/ui/Chip.vue';
import IconBadge from '../components/ui/IconBadge.vue';
import IconPicker from '../components/ui/IconPicker.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import { useAccountStore } from '../store/accounts';
import { useCategoryStore } from '../store/categories';
import { useTransactionStore } from '../store/transactions';
import { useToast } from '../composables/useToast';
import { ACCOUNT_KINDS, accountIdOf, balanceOf as accountBalance, initialFor, kindLabel, totalBalance } from '../lib/accounts';
import { BANKS, LENDER_OPTIONS, OTHER_LENDER } from '../lib/banks';
import { useRecurringStore } from '../store/recurring';
import { useDebtStore } from '../store/debts';
import { today } from '../lib/dates';
import { formatMoney, parseMoney, parseSignedMoney } from '../lib/money';
import type { Account, AccountKind } from '../types/Account';

const accounts = useAccountStore();
const transactions = useTransactionStore();
const categories = useCategoryStore();
const toast = useToast();
const recurring = useRecurringStore();
const debts = useDebtStore();

const showArchived = ref(false);
const visibleAccounts = computed(() => accounts.accounts.filter(a => showArchived.value || !a.archived));
const archivedCount = computed(() => accounts.accounts.filter(a => a.archived).length);
const total = computed(() => totalBalance(accounts.accounts, transactions.transactions, today()));
const balanceOf = (account: Account) => accountBalance(account, accounts.accounts, transactions.transactions, today());
const defaultIcon = (kind: AccountKind) => (kind === 'cash' ? 'dinero' : kind === 'savings' ? 'hucha' : 'banco');

const formOpen = ref(false);
const editing = ref<Account | null>(null);
const name = ref('');
const kind = ref<AccountKind>('checking');
const balance = ref('');
const color = ref(0);
const icon = ref('banco');
const makeMain = ref(false);
const saving = ref(false);
const confirmingDelete = ref(false);
const bankChoice = ref('');
const bankOther = ref('');
const moveTo = ref('');
const errors = reactive({ name: '', balance: '', move: '', bank: '' });
const otherOptions = computed(() => accounts.accounts.filter(a => a.id !== editing.value?.id && !a.archived).map(a => ({ value: a.id, label: a.name })));

const usage = computed(() => !!editing.value && transactions.transactions.some(t => accountIdOf(t, accounts.accounts) === editing.value?.id));

function openNew() {
  editing.value = null;
  name.value = '';
  kind.value = 'checking';
  balance.value = '';
  color.value = accounts.accounts.length % 8;
  icon.value = 'banco';
  makeMain.value = false;
  bankChoice.value = '';
  bankOther.value = '';
  confirmingDelete.value = false;
  Object.assign(errors, { name: '', balance: '', bank: '' });
  formOpen.value = true;
}

function openEdit(account: Account) {
  editing.value = account;
  name.value = account.name;
  kind.value = account.kind;
  balance.value = (accountBalance(account, accounts.accounts, transactions.transactions, today()) / 100).toFixed(2).replace('.', ',');
  color.value = account.color;
  icon.value = account.icon ?? defaultIcon(account.kind);
  makeMain.value = false;
  const known = BANKS.includes(account.bank ?? '');
  bankChoice.value = !account.bank ? '' : known ? account.bank : OTHER_LENDER;
  bankOther.value = account.bank && !known ? account.bank : '';
  confirmingDelete.value = false;
  Object.assign(errors, { name: '', balance: '', bank: '' });
  formOpen.value = true;
}

async function save() {
  const cents = balance.value.trim() ? parseSignedMoney(balance.value) : 0;
  errors.name = name.value.trim() ? '' : 'Escribe un nombre.';
  errors.balance = cents === null ? 'Escribe un importe válido.' : '';
  const bank = kind.value === 'cash' ? '' : bankChoice.value === OTHER_LENDER ? bankOther.value.trim() : bankChoice.value;
  errors.bank = bankChoice.value === OTHER_LENDER && !bank ? 'Escribe el nombre del banco.' : '';
  if (errors.name || errors.balance || errors.bank || cents === null) return;

  saving.value = true;
  let ok: boolean;
  if (editing.value) {
    const current = editing.value;
    const initialCents = initialFor(cents, current, accounts.accounts, transactions.transactions, today());
    const next: Account = { ...current, name: name.value.trim(), kind: kind.value, color: color.value, icon: icon.value, initialCents, initialSet: true };
    if (bank) next.bank = bank;
    else delete next.bank;
    ok = await accounts.update(next);
    if (ok && makeMain.value) ok = await accounts.setMain(current.id);
  } else {
    ok = !!(await accounts.add({ name: name.value.trim(), kind: kind.value, color: color.value, icon: icon.value, initialCents: cents, initialSet: true, ...(bank ? { bank } : {}) }));
  }
  saving.value = false;
  if (ok) {
    toast.success(editing.value ? 'Cuenta actualizada' : 'Cuenta creada');
    formOpen.value = false;
  }
}

async function toggleArchive() {
  if (!editing.value) return;
  if (await accounts.update({ ...editing.value, archived: !editing.value.archived })) {
    toast.success(editing.value.archived ? 'Cuenta reactivada' : 'Cuenta archivada');
    formOpen.value = false;
  }
}

async function remove() {
  const target = editing.value;
  if (!target) return;
  if (!confirmingDelete.value) {
    moveTo.value = otherOptions.value[0]?.value ?? '';
    confirmingDelete.value = true;
    return;
  }
  const destination = accounts.byId(moveTo.value);
  if (usage.value && !destination) return;

  saving.value = true;
  if (destination) {
    const asDefault = destination.main || (target.main && accounts.mainId === target.id);
    // Los movimientos sin cuenta propia caían en la principal: si era esta, hay que marcarlos antes de borrarla.
    if (target.main && !(await accounts.setMain(destination.id))) return void (saving.value = false);
    const ids = new Set(transactions.transactions.filter(t => accountIdOf(t, accounts.accounts) === target.id).map(t => t.id));
    for (const t of transactions.transactions.filter(item => ids.has(item.id))) {
      const next = { ...t };
      if (asDefault || destination.main || target.main) delete next.accountId;
      else next.accountId = destination.id;
      if (!(await transactions.update(next))) return void (saving.value = false);
    }
    for (const rule of recurring.rules.filter(r => r.accountId === target.id)) {
      const next = { ...rule };
      if (destination.main || target.main) delete next.accountId;
      else next.accountId = destination.id;
      await recurring.update(next);
    }
    for (const debt of debts.debts.filter(d => d.accountId === target.id)) {
      const next = { ...debt };
      if (destination.main || target.main) delete next.accountId;
      else next.accountId = destination.id;
      await debts.update(next);
    }
  }
  const ok = await accounts.remove(target.id);
  saving.value = false;
  if (ok) {
    toast.success('Cuenta borrada');
    formOpen.value = false;
  }
}

const moveOpen = ref(false);
const from = ref('');
const to = ref('');
const moveAmount = ref('');
const moveDate = ref(today());
const accountOptions = computed(() => accounts.active.map(a => ({ value: a.id, label: a.name })));

function openMove() {
  from.value = accounts.active[0]?.id ?? '';
  to.value = accounts.active[1]?.id ?? '';
  moveAmount.value = '';
  moveDate.value = today();
  errors.move = '';
  moveOpen.value = true;
}

async function submitMove() {
  const cents = parseMoney(moveAmount.value);
  errors.move = !cents || cents <= 0 ? 'Escribe un importe mayor que 0.' : from.value === to.value ? 'Elige dos cuentas distintas.' : '';
  if (errors.move || !cents) return;

  saving.value = true;
  const transferId = crypto.randomUUID();
  const fromName = accounts.byId(from.value)?.name ?? 'otra cuenta';
  const toName = accounts.byId(to.value)?.name ?? 'otra cuenta';
  const expense = await categories.ensure('Traspasos', 'expense', 4);
  const income = await categories.ensure('Traspasos', 'income', 4);
  const out = expense && (await transactions.add({ type: 'expense', description: `Traspaso a ${toName}`, categoryId: expense.id, amountCents: cents, date: moveDate.value, transferId, accountId: from.value }));
  const into = income && out && (await transactions.add({ type: 'income', description: `Traspaso desde ${fromName}`, categoryId: income.id, amountCents: cents, date: moveDate.value, transferId, accountId: to.value }));
  if (out && !into) await transactions.remove(out.id);
  saving.value = false;
  if (into) {
    toast.success('Traspaso hecho');
    moveOpen.value = false;
  }
}

</script>
