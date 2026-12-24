<template>
  <PageHeader title="Ahorros" subtitle="Metas con nombre y cuánto llevas de cada una.">
    <AppButton :icon="Plus" @click="openNew">Nueva meta</AppButton>
  </PageHeader>

  <AppCard v-if="goals.goals.length" class="grid gap-4 sm:grid-cols-3">
    <div class="flex flex-col"><span class="text-[13px] text-muted">Ahorrado</span><span class="font-display text-2xl font-bold tabular-nums text-accent">{{ formatMoney(totalSaved) }}</span></div>
    <div class="flex flex-col"><span class="text-[13px] text-muted">Objetivo total</span><span class="font-display text-2xl font-bold tabular-nums">{{ formatMoney(totalTarget) }}</span></div>
    <div class="flex flex-col"><span class="text-[13px] text-muted">Progreso</span><span class="font-display text-2xl font-bold tabular-nums">{{ totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0 }} %</span></div>
  </AppCard>

  <section v-if="goals.goals.length" class="grid gap-4 md:grid-cols-2">
    <AppCard v-for="goal in goals.goals" :key="goal.id" class="flex flex-col gap-3">
      <CardArt :skin-id="skinIdOf(goal)" set="goal" compact class="min-h-28 max-md:min-h-44">
        <!-- En móvil el texto va arriba, junto al icono: abajo lo tapan las ilustraciones de la portada. -->
        <div class="contents max-md:flex max-md:items-start max-md:gap-3">
        <div class="flex items-start justify-between gap-3">
          <span class="flex size-10 items-center justify-center rounded-xl bg-current/15"><component :is="iconComponent(goal.icon ?? 'hucha')" :size="20" aria-hidden="true" /></span>
          <Chip v-if="goal.savedCents >= goal.targetCents" tone="good">Conseguida</Chip>
        </div>
        <div class="max-md:min-w-0">
          <h2 class="truncate font-semibold">{{ goal.name }}</h2>
          <p class="font-display text-3xl font-bold tabular-nums">{{ Math.round(percentOf(goal)) }} %</p>
        </div>
        </div>
      </CardArt>
      <ProgressBar :percent="percentOf(goal)" :label="`Meta ${goal.name}`" />
      <p class="flex justify-between text-sm">
        <span class="tabular-nums text-muted">{{ formatMoney(goal.savedCents) }} de {{ formatMoney(goal.targetCents) }}</span>
        <span v-if="goal.targetCents > goal.savedCents" class="tabular-nums font-medium">Faltan {{ formatMoney(goal.targetCents - goal.savedCents) }}</span>
      </p>
      <p v-if="goal.monthlyCents" class="rounded-xl bg-bg p-3 text-[13px] text-muted">
        Aportas <span class="font-medium tabular-nums text-ink">{{ formatMoney(goal.monthlyCents) }}</span> el día {{ goal.contribDay || 1 }} de cada mes<template v-if="reachedMonth(goal)">; a este ritmo la consigues en <span class="font-medium text-ink">{{ monthLabel(reachedMonth(goal)!).toLowerCase() }}</span></template>.
      </p>
      <ul v-if="history(goal.id).length" class="flex flex-col gap-1.5 border-t border-line pt-3 text-[13px]">
        <li v-for="item in history(goal.id)" :key="item.id" class="flex justify-between gap-3 text-muted">
          <span class="truncate">{{ shortDate(item.date) }} · {{ item.description }}</span>
          <span :class="['tabular-nums', item.type === 'expense' ? 'text-accent' : '']">{{ item.type === 'expense' ? '+' : '−' }}{{ formatMoney(item.amountCents) }}</span>
        </li>
      </ul>
      <div class="grid grid-cols-2 gap-1 sm:flex sm:flex-wrap sm:justify-end">
        <AppButton variant="ghost" :icon="Pencil" @click="edit(goal)">Editar</AppButton>
        <AppButton variant="ghost" :icon="Minus" :disabled="goal.savedCents === 0" @click="openMove(goal, 'withdraw')">Retirar</AppButton>
        <AppButton class="max-sm:order-first max-sm:col-span-2" variant="secondary" :icon="Plus" @click="openMove(goal, 'deposit')">Aportar</AppButton>
      </div>
    </AppCard>
  </section>

  <AppCard v-else>
    <EmptyState :icon="PiggyBank" title="Aún no tienes metas de ahorro" text="Crea una meta, como un viaje, un colchón o un regalo, y ve sumando lo que apartas. Es opcional.">
      <AppButton :icon="Plus" @click="openNew">Crear la primera</AppButton>
    </EmptyState>
  </AppCard>

  <AppModal v-model="formOpen" :title="editing ? 'Editar meta' : 'Nueva meta de ahorro'">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
      <AppField v-model="name" label="Nombre" placeholder="Ej. Viaje a Japón" :error="errors.name" />
      <SkinPicker v-model="skin" set="goal" label="Portada de la meta" />
      <IconPicker v-model="icon" />
      <AppField v-model="target" label="Objetivo (€)" inputmode="decimal" placeholder="0,00" :error="errors.target" />
      <AppField v-if="!editing" v-model="initial" label="Ya tengo ahorrado (€)" inputmode="decimal" placeholder="Opcional" :error="errors.initial" />
      <div class="grid gap-4 sm:grid-cols-2">
        <AppField v-model="monthly" label="Aportación fija al mes (€)" inputmode="decimal" placeholder="Opcional" :error="errors.monthly" />
        <AppField v-model="contribDay" label="Día de aportación (1-31)" inputmode="numeric" placeholder="1" :error="errors.contribDay" />
      </div>
      <p class="-mt-2 text-xs text-muted">Con una aportación fija, cada mes se apunta sola como gasto en Ahorro y se suma a la meta.</p>
      <div class="modal-actions">
        <AppButton v-if="editing" variant="danger" :icon="Trash2" class="mr-auto" @click="remove">{{ confirmingDelete ? 'Confirmar borrado' : 'Borrar' }}</AppButton>
        <AppButton variant="ghost" @click="formOpen = false">Cancelar</AppButton>
        <AppButton type="submit">Guardar</AppButton>
      </div>
    </form>
  </AppModal>

  <AppModal v-model="moveOpen" :title="`${moveKind === 'deposit' ? 'Aportar a' : 'Retirar de'} ${moving?.name ?? ''}`">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="submitMove">
      <AppField v-model="amount" label="Importe (€)" inputmode="decimal" placeholder="0,00" :error="amountError" />
      <label class="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
        <input v-model="recordMovement" type="checkbox" class="mt-0.5 size-5 accent-accent" />
        <span v-if="moveKind === 'deposit'">Descontarlo de mi saldo<span class="block text-xs text-muted">Crea un gasto en la categoría Ahorro.</span></span>
        <span v-else>Sumarlo a mi saldo<span class="block text-xs text-muted">Crea un ingreso en la categoría Ahorro.</span></span>
      </label>
      <div class="modal-actions">
        <AppButton variant="ghost" @click="moveOpen = false">Cancelar</AppButton>
        <AppButton type="submit">{{ moveKind === 'deposit' ? 'Aportar' : 'Retirar' }}</AppButton>
      </div>
    </form>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { Minus, Pencil, PiggyBank, Plus, Trash2 } from '@lucide/vue';
import AppButton from '@/shared/ui/AppButton.vue';
import AppCard from '@/shared/ui/AppCard.vue';
import AppField from '@/shared/ui/AppField.vue';
import AppModal from '@/shared/ui/AppModal.vue';
import CardArt from '@/shared/ui/CardArt.vue';
import Chip from '@/shared/ui/Chip.vue';
import EmptyState from '@/shared/ui/EmptyState.vue';
import IconPicker from '@/shared/ui/IconPicker.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import ProgressBar from '@/shared/ui/ProgressBar.vue';
import SkinPicker from '@/shared/ui/SkinPicker.vue';
import { useCategoryStore } from '@/features/categories';
import { useGoalStore } from '../store/goals';
import { useTransactionStore } from '@/features/transactions';
import { useToast } from '@/shared/composables/useToast';
import { currentMonth, monthLabel, shiftMonth, today, shortDate } from '@/shared/lib/dates';
import { ART_SETS, artByKey } from '@/shared/lib/artSets';
import { goalReachedMonth } from '../lib/goals';
import { iconComponent } from '@/shared/lib/icons';
import { formatMoney, parseMoney } from '@/shared/lib/money';
import type { Goal } from '@/shared/types/Goal';

const goals = useGoalStore();
const transactions = useTransactionStore();
const categories = useCategoryStore();
const toast = useToast();

// Las metas anteriores a las portadas usan el diseño que corresponde a su color.
const skinIdOf = (goal: Goal) => goal.skin ?? artByKey('goal', goal.id);
const percentOf = (goal: Goal) => (goal.targetCents > 0 ? Math.min((goal.savedCents / goal.targetCents) * 100, 100) : 0);
const reachedMonth = (goal: Goal) => goalReachedMonth(goal, currentMonth());
const history = (id: string) => transactions.transactions.filter(t => t.goalId === id).slice(0, 3);
const totalSaved = computed(() => goals.goals.reduce((sum, g) => sum + g.savedCents, 0));
const totalTarget = computed(() => goals.goals.reduce((sum, g) => sum + g.targetCents, 0));

const formOpen = ref(false);
const editing = ref<Goal | null>(null);
const confirmingDelete = ref(false);
const name = ref('');
const target = ref('');
const initial = ref('');
const monthly = ref('');
const contribDay = ref('');
const skin = ref(ART_SETS.goal[0].id);
const icon = ref('hucha');
const errors = reactive({ name: '', target: '', initial: '', monthly: '', contribDay: '' });
const resetErrors = () => Object.assign(errors, { name: '', target: '', initial: '', monthly: '', contribDay: '' });

function openNew() {
  editing.value = null;
  name.value = target.value = initial.value = monthly.value = contribDay.value = '';
  skin.value = ART_SETS.goal[goals.goals.length % ART_SETS.goal.length].id;
  icon.value = 'hucha';
  resetErrors();
  confirmingDelete.value = false;
  formOpen.value = true;
}

function edit(goal: Goal) {
  editing.value = goal;
  skin.value = skinIdOf(goal);
  icon.value = goal.icon ?? 'hucha';
  name.value = goal.name;
  target.value = (goal.targetCents / 100).toFixed(2).replace('.', ',');
  monthly.value = goal.monthlyCents ? (goal.monthlyCents / 100).toFixed(2).replace('.', ',') : '';
  contribDay.value = goal.contribDay ? String(goal.contribDay) : '';
  resetErrors();
  confirmingDelete.value = false;
  formOpen.value = true;
}

// Los campos de aportación solo se guardan si hay importe; así no se escriben valores vacíos en la base de datos.
function withSchedule<T extends Omit<Goal, 'id'> | Goal>(goal: T, monthlyCents: number, day: number, isNew = false): T {
  const next = { ...goal } as T & Partial<Goal>;
  delete next.monthlyCents;
  delete next.contribDay;
  if (monthlyCents > 0) {
    next.monthlyCents = monthlyCents;
    if (day > 0) next.contribDay = day;
    // Una aportación nueva empieza este mes, sin reclamar meses anteriores.
    if (isNew || !next.closedThrough) next.closedThrough = shiftMonth(currentMonth(), -1);
  }
  return next;
}

async function submit() {
  const targetCents = parseMoney(target.value);
  const initialCents = initial.value.trim() ? parseMoney(initial.value) : 0;
  errors.name = name.value.trim() ? '' : 'Ponle un nombre.';
  errors.target = targetCents && targetCents > 0 ? '' : 'Escribe un objetivo mayor que 0.';
  errors.initial = initialCents === null ? 'Escribe un importe válido.' : '';
  const monthlyCents = monthly.value.trim() ? parseMoney(monthly.value) : 0;
  const day = contribDay.value.trim() ? Number(contribDay.value) : 0;
  errors.monthly = monthlyCents === null ? 'Escribe un importe válido.' : '';
  errors.contribDay = Number.isInteger(day) && day >= 0 && day <= 31 ? '' : 'Un día entre 1 y 31.';
  if (Object.values(errors).some(Boolean) || !targetCents || initialCents === null || monthlyCents === null) return;

  const ok = editing.value
    ? await goals.update(withSchedule({ ...editing.value, name: name.value.trim(), targetCents, skin: skin.value, icon: icon.value }, monthlyCents, day))
    : !!(await goals.add(withSchedule({ name: name.value.trim(), targetCents, savedCents: initialCents, color: goals.goals.length % 8, skin: skin.value, icon: icon.value }, monthlyCents, day, true)));
  if (ok) {
    toast.success('Meta guardada');
    formOpen.value = false;
  }
}

async function remove() {
  if (!editing.value) return;
  if (!confirmingDelete.value) {
    confirmingDelete.value = true;
    return;
  }
  if (await goals.remove(editing.value.id)) {
    toast.success('Meta borrada');
    formOpen.value = false;
  }
}

const moveOpen = ref(false);
const moving = ref<Goal | null>(null);
const moveKind = ref<'deposit' | 'withdraw'>('deposit');
const amount = ref('');
const amountError = ref('');
const recordMovement = ref(true);

function openMove(goal: Goal, kind: 'deposit' | 'withdraw') {
  moving.value = goal;
  moveKind.value = kind;
  amount.value = '';
  amountError.value = '';
  recordMovement.value = true;
  moveOpen.value = true;
}

async function submitMove() {
  const cents = parseMoney(amount.value);
  if (!moving.value || !cents || cents <= 0) {
    amountError.value = 'Escribe un importe mayor que 0.';
    return;
  }
  if (moveKind.value === 'withdraw' && cents > moving.value.savedCents) {
    amountError.value = 'Es más de lo que tienes ahorrado.';
    return;
  }
  const savedCents = moving.value.savedCents + (moveKind.value === 'deposit' ? cents : -cents);
  const goal = moving.value;
  if (!(await goals.update({ ...goal, savedCents }))) return;

  if (recordMovement.value) {
    const deposit = moveKind.value === 'deposit';
    const category = await categories.ensure('Ahorro', deposit ? 'expense' : 'income', 0);
    if (category) {
      await transactions.add({
        type: deposit ? 'expense' : 'income',
        description: `${deposit ? 'Aportación a' : 'Retirada de'} ${goal.name}`,
        categoryId: category.id,
        amountCents: cents,
        date: today(),
        goalId: goal.id
      });
    }
  }
  toast.success(moveKind.value === 'deposit' ? 'Aportación guardada' : 'Retirada guardada');
  moveOpen.value = false;
}

</script>
