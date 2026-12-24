<template>
  <AppModal v-model="open" :title="editing ? 'Editar gasto' : 'Nuevo gasto compartido'" wide>
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <div class="grid gap-4 sm:grid-cols-2">
        <AppField v-model="description" label="Descripción" placeholder="Ej. Compra del súper" :error="errors.description" />
        <AppField v-model="amount" label="Importe (€)" inputmode="decimal" placeholder="0,00" :error="errors.amount" />
        <AppSelect v-model="paidBy" label="Lo pagó" :options="memberOptions" />
        <AppField v-model="date" label="Fecha" type="date" />
      </div>

      <fieldset class="flex flex-col gap-3">
        <legend class="mb-1 text-[13px] font-medium">Reparto</legend>
        <Segmented v-model="mode" label="Tipo de reparto" :options="[{ value: 'equal', label: 'A partes iguales' }, { value: 'custom', label: 'Importes distintos' }]" />

        <ul class="flex flex-col divide-y divide-line rounded-xl border border-line">
          <li v-for="member in memberList" :key="member.id" class="flex min-h-12 items-center gap-3 px-3.5">
            <template v-if="mode === 'equal'">
              <input :id="`in-${member.id}`" v-model="included" type="checkbox" :value="member.id" class="size-4 accent-(--accent)" />
              <label :for="`in-${member.id}`" class="flex min-h-11 flex-1 items-center text-sm">{{ member.name }}</label>
              <span class="text-sm tabular-nums text-muted">{{ included.includes(member.id) ? formatMoney(preview[member.id] ?? 0) : '—' }}</span>
            </template>
            <template v-else>
              <label :for="`am-${member.id}`" class="flex-1 text-sm">{{ member.name }}</label>
              <input :id="`am-${member.id}`" v-model="custom[member.id]" inputmode="decimal" placeholder="0,00" :aria-label="`Importe de ${member.name}`" class="min-h-10 w-28 rounded-lg border border-line bg-bg px-3 text-right text-sm tabular-nums max-md:text-base" />
            </template>
          </li>
        </ul>
        <p v-if="mode === 'custom'" :class="['text-xs', customDiff === 0 ? 'text-accent' : 'text-muted']">
          {{ customDiff === 0 ? 'El reparto cuadra.' : customDiff > 0 ? `Faltan ${formatMoney(customDiff)} por repartir.` : `Te pasas ${formatMoney(-customDiff)}.` }}
        </p>
        <p v-if="errors.split" role="alert" class="text-xs text-neg">{{ errors.split }}</p>
      </fieldset>

      <AppField v-model="notes" label="Notas (opcional)" placeholder="Ej. Incluye la factura de la luz" />

      <fieldset v-if="paidBy === userStore.user?.id" class="flex flex-col gap-3 rounded-xl border border-line p-3.5">
        <label class="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
          <input v-model="recordMine" type="checkbox" class="size-5 accent-(--accent)" />
          Registrarlo también en mi cuenta
        </label>
        <template v-if="recordMine">
          <AppSelect v-model="recordCategory" label="Categoría en mi cuenta" :options="recordCategoryOptions" />
          <AppSelect v-if="cards.length" v-model="payWith" label="Pagar con" :options="payOptions" />
          <AppSelect v-if="showAccount" v-model="accountId" label="Pagar desde" :options="accountOptions" />
          <p class="text-xs text-muted">Sale de {{ payWith === ACCOUNT ? 'tu cuenta' : 'la tarjeta' }} el importe entero que has pagado. Lo que te devuelvan los demás lo apuntas al saldar el espacio.</p>
        </template>
      </fieldset>

      <div class="modal-actions">
        <AppButton v-if="editing" variant="danger" :icon="Trash2" class="mr-auto" @click="remove">{{ confirmingDelete ? 'Confirmar borrado' : 'Borrar' }}</AppButton>
        <AppButton variant="ghost" @click="open = false">Cancelar</AppButton>
        <AppButton type="submit" :loading="saving">{{ editing ? 'Guardar' : 'Añadir gasto' }}</AppButton>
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
import Segmented from '@/shared/ui/Segmented.vue';
import { useAccountChoice } from '@/features/accounts';
import { ACCOUNT, usePayWith } from '@/features/debts';
import { useCategoryStore } from '@/features/categories';
import { useSharedRecord } from '../composables/useSharedRecord';
import { useSpaceStore } from '../store/spaces';
import { useUserStore } from '@/shared/session/user';
import { useToast } from '@/shared/composables/useToast';
import { today } from '@/shared/lib/dates';
import { formatMoney, parseMoney } from '@/shared/lib/money';
import { equalSplit, splitTotal } from '../lib/split';
import type { SharedExpense, Space } from '../types/Space';

const open = defineModel<boolean>({ default: false });
const props = defineProps<{ space: Space; editing?: SharedExpense | null; defaultDate?: string }>();

const spaces = useSpaceStore();
const userStore = useUserStore();
const toast = useToast();

const description = ref('');
const amount = ref('');
const paidBy = ref('');
const date = ref(today());
const notes = ref('');
const mode = ref<'equal' | 'custom'>('equal');
const included = ref<string[]>([]);
const custom = reactive<Record<string, string>>({});
const recordMine = ref(true);
const recordCategory = ref('');
const saving = ref(false);
const confirmingDelete = ref(false);
const errors = reactive({ description: '', amount: '', split: '' });

const memberList = computed(() => props.space.memberIds.map(id => ({ id, name: props.space.members[id]?.name ?? 'Miembro' })));
const categories = useCategoryStore();
const shared = useSharedRecord();
const { cards, options: payOptions, cardIdOf } = usePayWith();
const { accountId, options: accountOptions, visible: accountsVisible, reset: resetAccount, payload: accountPayload } = useAccountChoice();
const payWith = ref(ACCOUNT);
const showAccount = computed(() => recordMine.value && accountsVisible.value && payWith.value === ACCOUNT);
const recordCategoryOptions = computed(() => categories.ofType('expense').map(c => ({ value: c.id, label: c.name })));
const memberOptions = computed(() => memberList.value.map(m => ({ value: m.id, label: m.name })));

const totalCents = computed(() => parseMoney(amount.value) ?? 0);
const preview = computed(() => equalSplit(totalCents.value, included.value));
const customDiff = computed(() => totalCents.value - memberList.value.reduce((sum, m) => sum + (parseMoney(custom[m.id] ?? '') ?? 0), 0));

watch(open, isOpen => {
  if (!isOpen) return;
  Object.assign(errors, { description: '', amount: '', split: '' });
  confirmingDelete.value = false;
  const e = props.editing;
  description.value = e?.description ?? '';
  amount.value = e ? (e.amountCents / 100).toFixed(2).replace('.', ',') : '';
  paidBy.value = e?.paidBy ?? userStore.user?.id ?? props.space.memberIds[0];
  date.value = e?.date ?? props.defaultDate ?? today();
  notes.value = e?.notes ?? '';
  const linked = e ? shared.linkedTo(e.id) : undefined;
  recordMine.value = e ? !!linked : true;
  recordCategory.value = linked?.categoryId ?? recordCategoryOptions.value[0]?.value ?? '';
  payWith.value = linked?.cardId ?? ACCOUNT;
  resetAccount(linked?.accountId);
  included.value = e ? Object.keys(e.split) : [...props.space.memberIds];
  for (const m of memberList.value) custom[m.id] = e?.split[m.id] ? (e.split[m.id] / 100).toFixed(2).replace('.', ',') : '';
  // Un reparto guardado se muestra como "iguales" solo si coincide con el reparto igualitario.
  mode.value = e && JSON.stringify(e.split) !== JSON.stringify(equalSplit(e.amountCents, Object.keys(e.split))) ? 'custom' : 'equal';
});

async function submit() {
  const cents = parseMoney(amount.value);
  errors.description = description.value.trim() ? '' : 'Añade una descripción.';
  errors.amount = cents && cents > 0 ? '' : 'Escribe un importe mayor que 0.';
  errors.split = '';
  if (errors.description || errors.amount || !cents) return;

  let split: Record<string, number>;
  if (mode.value === 'equal') {
    if (included.value.length === 0) {
      errors.split = 'Elige al menos a una persona.';
      return;
    }
    split = equalSplit(cents, included.value);
  } else {
    split = Object.fromEntries(
      memberList.value.map(m => [m.id, parseMoney(custom[m.id] ?? '') ?? 0] as const).filter(([, v]) => v > 0)
    );
    if (splitTotal(split) !== cents) {
      errors.split = 'Los importes tienen que sumar el total del gasto.';
      return;
    }
  }

  const data = { description: description.value.trim(), amountCents: cents, paidBy: paidBy.value, date: date.value, split, notes: notes.value.trim() || undefined };

  saving.value = true;
  const mine = recordMine.value && paidBy.value === userStore.user?.id && !!recordCategory.value;
  let saved: SharedExpense | null;
  if (props.editing) {
    const next = { ...props.editing, ...data };
    saved = (await spaces.updateExpense(props.space.id, next)) ? next : null;
  } else {
    saved = (await spaces.addExpense(props.space.id, { ...data, status: 'pending' })) ?? null;
  }
  if (saved) await shared.sync(props.space.id, saved, mine, recordCategory.value, { ...cardIdOf(payWith.value), ...(showAccount.value ? accountPayload() : {}) });
  const ok = !!saved;
  saving.value = false;

  if (ok) {
    toast.success(props.editing ? 'Gasto actualizado' : 'Gasto añadido');
    open.value = false;
  }
}

async function remove() {
  if (!props.editing) return;
  if (!confirmingDelete.value) {
    confirmingDelete.value = true;
    return;
  }
  const id = props.editing.id;
  if (await spaces.removeExpense(props.space.id, id)) {
    await shared.unlink(id);
    toast.success('Gasto borrado');
    open.value = false;
  }
}
</script>
