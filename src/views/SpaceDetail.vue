<template>
  <template v-if="space">
    <RouterLink to="/spaces" class="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
      <ChevronLeft :size="16" aria-hidden="true" /> Espacios
    </RouterLink>

    <PageHeader :title="space.name" :subtitle="`${isOngoing ? 'Mes a mes' : 'Viaje o evento'} · ${space.memberIds.length} ${space.memberIds.length === 1 ? 'miembro' : 'miembros'}`">
      <button type="button" class="flex min-h-11 items-center gap-2 rounded-xl px-2 hover:bg-hover" aria-label="Miembros e invitaciones" @click="membersOpen = true">
        <div class="flex -space-x-2">
          <UserAvatar v-for="(id, index) in space.memberIds" :key="id" :name="nameOf(id)" :size="32" :color-index="index" />
        </div>
      </button>
      <AppButton variant="secondary" :icon="UserPlus" @click="membersOpen = true">Invitar</AppButton>
      <AppButton :icon="Plus" @click="openNew">Añadir gasto</AppButton>
    </PageHeader>

    <CardArt :skin-id="space.skin ?? artByKey('space', space.id)" set="space" compact class="min-h-24">
      <div class="flex items-start justify-between gap-3">
        <span class="flex size-10 items-center justify-center rounded-xl bg-current/15"><component :is="iconComponent(space.icon ?? 'familia')" :size="20" aria-hidden="true" /></span>
        <button type="button" class="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium hover:bg-current/10" @click="openLook"><Palette :size="16" aria-hidden="true" /> Personalizar</button>
      </div>
      <p class="font-display text-lg font-semibold">{{ space.name }}</p>
    </CardArt>

    <p class="rounded-xl bg-hover px-4 py-3 text-sm text-muted">
      <template v-if="isOngoing">Apunta cada gasto con quién lo pagó y entre quién se reparte. Aquí ves cada mes por separado, quién debe a quién ese mes y, arriba, el total general de lo que sigue pendiente.</template>
      <template v-else>Apunta cada gasto con quién lo pagó y entre quién se reparte. Cuadra suma lo que ha puesto cada persona, lo compara con lo que le corresponde y te dice quién debe a quién.</template>
    </p>

    <AppCard class="flex flex-col gap-4">
      <div class="flex items-center justify-between gap-3">
        <h2 class="font-display text-lg font-semibold">{{ isOngoing ? 'General: todos los meses' : 'Cómo va el reparto' }}</h2>
        <Chip tone="neutral">{{ expenses.length }} {{ expenses.length === 1 ? 'gasto' : 'gastos' }} · {{ formatMoney(expenses.reduce((sum, e) => sum + e.amountCents, 0)) }}</Chip>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full min-w-96 border-collapse text-sm">
          <thead>
            <tr class="text-left text-xs font-semibold uppercase tracking-wide text-muted">
              <th scope="col" class="pb-2 pr-3">Persona</th>
              <th scope="col" class="pb-2 px-3 text-right">Ha puesto</th>
              <th scope="col" class="pb-2 px-3 text-right">Le corresponde</th>
              <th scope="col" class="pb-2 pl-3 text-right">Saldo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, index) in people" :key="row.id" class="border-t border-line">
              <td class="py-2.5 pr-3"><span class="flex items-center gap-2"><UserAvatar :name="nameOf(row.id)" :size="24" :color-index="index" />{{ nameOf(row.id) }}</span></td>
              <td class="px-3 py-2.5 text-right tabular-nums">{{ formatMoney(row.paidCents) }}</td>
              <td class="px-3 py-2.5 text-right tabular-nums">{{ formatMoney(row.shareCents) }}</td>
              <td :class="['pl-3 py-2.5 text-right font-semibold tabular-nums', row.balanceCents > 0 ? 'text-accent' : row.balanceCents < 0 ? 'text-neg' : 'text-muted']">{{ row.balanceCents > 0 ? '+' : '' }}{{ formatMoney(row.balanceCents) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="-mt-2 text-xs text-muted">Solo cuentan los gastos «por pagar». Un saldo positivo es dinero que le deben; negativo, dinero que debe.</p>

      <ul v-if="transfers.length" class="flex flex-col gap-2.5 border-t border-line pt-4">
        <li v-for="t in transfers" :key="`${t.from}-${t.to}`" class="flex flex-wrap items-center gap-2 text-sm">
          <UserAvatar :name="nameOf(t.from)" :size="28" />
          <strong>{{ nameOf(t.from) }}</strong>
          <ArrowRight :size="14" class="text-muted" aria-hidden="true" />
          <UserAvatar :name="nameOf(t.to)" :size="28" />
          <strong>{{ nameOf(t.to) }}</strong>
          <span class="ml-auto font-semibold tabular-nums">{{ formatMoney(t.cents) }}</span>
        </li>
      </ul>
      <p v-else class="border-t border-line pt-4 text-sm text-muted">Estáis a mano. No hay nada pendiente de cobrar o pagar.</p>
      <div v-if="transfers.length && !isOngoing" class="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <AppButton variant="secondary" :icon="Check" @click="settleAll">Marcar todo como pagado</AppButton>
        <span class="text-xs text-muted">Mueve los gastos de «Por pagar» a «Pagado».</span>
      </div>
    </AppCard>

    <template v-if="isOngoing">
      <AppCard v-if="months.length" class="flex flex-col gap-3">
        <h2 class="font-display text-lg font-semibold">Mes a mes</h2>
        <ul class="flex flex-col divide-y divide-line">
          <li v-for="item in months" :key="item.month">
            <button type="button" :class="['flex min-h-14 w-full flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-left', item.month === month ? 'font-semibold' : '']" @click="month = item.month">
              <span class="min-w-28 capitalize">{{ monthLabel(item.month) }}</span>
              <span class="tabular-nums text-muted">{{ formatMoney(item.totalCents) }} · {{ item.count }} {{ item.count === 1 ? 'gasto' : 'gastos' }}</span>
              <span class="ml-auto flex items-center gap-2 text-sm">
                <Chip v-if="item.settled" tone="good">Saldado</Chip>
                <template v-else>
                  <span v-for="t in item.transfers" :key="`${t.from}-${t.to}`" class="text-muted">{{ nameOf(t.from) }} debe {{ formatMoney(t.cents) }} a {{ nameOf(t.to) }}</span>
                  <Chip v-if="!item.transfers.length" tone="neutral">A mano</Chip>
                </template>
              </span>
            </button>
          </li>
        </ul>
      </AppCard>

      <section class="flex flex-col gap-3" aria-label="Gastos del mes">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="font-display text-lg font-semibold capitalize">{{ monthLabel(month) }}</h2>
          <MonthPicker v-model="month" />
        </div>
        <AppCard class="flex flex-col gap-3">
          <p class="text-sm">Total del mes: <strong class="tabular-nums">{{ formatMoney(monthSummary.totalCents) }}</strong> · {{ monthSummary.count }} {{ monthSummary.count === 1 ? 'gasto' : 'gastos' }}</p>
          <ul v-if="monthSummary.transfers.length" class="flex flex-col gap-2">
            <li v-for="t in monthSummary.transfers" :key="`${t.from}-${t.to}`" class="flex flex-wrap items-center gap-2 text-sm">
              <strong>{{ nameOf(t.from) }}</strong> <ArrowRight :size="14" class="text-muted" aria-hidden="true" /> <strong>{{ nameOf(t.to) }}</strong>
              <span class="ml-auto font-semibold tabular-nums">{{ formatMoney(t.cents) }}</span>
            </li>
          </ul>
          <p v-else-if="monthSummary.count" class="text-sm text-muted">{{ monthSummary.settled ? 'Este mes ya está saldado.' : 'Este mes estáis a mano.' }}</p>
          <p v-else class="text-sm text-muted">Aún no hay gastos este mes. Añade el primero con «Añadir gasto».</p>
          <div v-if="monthSummary.count" class="flex flex-wrap items-center gap-3 border-t border-line pt-3">
            <AppButton v-if="!monthSummary.settled" variant="secondary" :icon="Check" @click="setMonthStatus('pending', 'paid')">Marcar el mes como pagado</AppButton>
            <AppButton v-else variant="ghost" @click="setMonthStatus('paid', 'pending')">Reabrir el mes</AppButton>
          </div>
        </AppCard>

        <ul v-if="monthItems.length" class="flex flex-col gap-2">
          <li v-for="expense in monthItems" :key="expense.id">
            <button type="button" class="flex w-full flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3.5 text-left hover:border-accent" @click="edit(expense)">
              <UserAvatar :name="nameOf(expense.paidBy)" :size="28" />
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium">{{ expense.description }}</span>
                <span class="block text-xs text-muted">Pagó {{ nameOf(expense.paidBy) }} · {{ shortDate(expense.date) }}<template v-if="Object.keys(expense.split).length < space.memberIds.length"> · entre {{ Object.keys(expense.split).map(nameOf).join(', ') }}</template></span>
              </span>
              <Chip v-if="expense.status !== 'pending'" tone="good">Pagado</Chip>
              <span class="text-sm font-semibold tabular-nums">{{ formatMoney(expense.amountCents) }}</span>
            </button>
          </li>
        </ul>
      </section>
    </template>

    <template v-else>
      <section class="grid gap-4 lg:grid-cols-3" aria-label="Tablero de gastos">
        <div
          v-for="column in columns"
          :key="column.status"
          :class="['flex min-h-48 flex-col gap-3 rounded-2xl border bg-hover/50 p-3 transition', dragOver === column.status ? 'border-accent' : 'border-line']"
          @dragover.prevent="dragOver = column.status"
          @dragleave="dragOver = null"
          @drop.prevent="drop(column.status)"
        >
          <header class="flex items-center justify-between px-1.5 pt-1">
            <h2 class="font-display text-base font-semibold">{{ column.label }}</h2>
            <Chip tone="neutral">{{ column.items.length }} · {{ formatMoney(column.total) }}</Chip>
          </header>

          <button
            v-for="expense in column.items"
            :key="expense.id"
            type="button"
            draggable="true"
            class="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3.5 text-left hover:border-accent"
            @dragstart="dragging = expense.id"
            @dragend="dragging = null; dragOver = null"
            @click="edit(expense)"
          >
            <span class="flex items-start justify-between gap-2">
              <span class="text-sm font-medium">{{ expense.description }}</span>
              <span class="text-sm font-semibold tabular-nums">{{ formatMoney(expense.amountCents) }}</span>
            </span>
            <span class="flex items-center gap-2 text-xs text-muted">
              <UserAvatar :name="nameOf(expense.paidBy)" :size="20" />
              Pagó {{ nameOf(expense.paidBy) }} · {{ shortDate(expense.date) }}
            </span>
            <span v-if="expense.notes" class="truncate text-xs text-muted">{{ expense.notes }}</span>
          </button>

          <p v-if="!column.items.length" class="px-2 py-6 text-center text-xs text-muted">{{ column.empty }}</p>
        </div>
      </section>

      <p class="text-xs text-muted">Arrastra un gasto de una columna a otra para cambiar su estado. Solo los gastos de «Por pagar» cuentan en los saldos.</p>
    </template>

    <ExpenseForm v-model="formOpen" :space="space" :editing="editing" :default-date="defaultDate" />

    <AppModal v-model="lookOpen" title="Personalizar el espacio">
      <div class="flex flex-col gap-4">
        <div class="flex flex-col gap-2">
          <span class="text-[13px] font-medium text-ink">Tipo de espacio</span>
          <Segmented v-model="lookKind" block label="Tipo de espacio" :options="KIND_OPTIONS" />
          <p class="text-xs text-muted">{{ lookKind === 'ongoing' ? 'Se ve mes a mes, con el total general.' : 'Un único reparto, sin separar por meses.' }}</p>
        </div>
        <SkinPicker v-model="lookSkin" set="space" label="Portada" />
        <IconPicker v-model="lookIcon" />
        <div class="flex justify-end gap-2.5">
          <AppButton variant="ghost" @click="lookOpen = false">Cancelar</AppButton>
          <AppButton @click="saveLook">Guardar</AppButton>
        </div>
      </div>
    </AppModal>

    <AppModal v-model="membersOpen" title="Miembros">
      <ul class="flex flex-col divide-y divide-line">
        <li v-for="(id, index) in space.memberIds" :key="id" class="flex items-center gap-3 py-2.5">
          <UserAvatar :name="nameOf(id)" :size="32" :color-index="index" />
          <span class="flex min-w-0 flex-1 flex-col"><span class="truncate text-sm font-medium">{{ nameOf(id) }}</span><span class="truncate text-xs text-muted">{{ space.members[id]?.email }}</span></span>
          <Chip v-if="id === space.ownerId" tone="neutral">Creador</Chip>
        </li>
        <li v-for="email in space.invitedEmails" :key="email" class="flex items-center gap-3 py-2.5">
          <span class="flex size-8 items-center justify-center rounded-full bg-hover text-muted"><Mail :size="14" aria-hidden="true" /></span>
          <span class="min-w-0 flex-1 truncate text-sm">{{ email }}</span>
          <Chip tone="warn">Pendiente</Chip>
          <button type="button" class="flex size-11 items-center justify-center rounded-lg text-muted hover:text-neg" :aria-label="`Cancelar invitación a ${email}`" @click="spaces.cancelInvite(space.id, email)">
            <X :size="16" aria-hidden="true" />
          </button>
        </li>
      </ul>

      <form class="flex flex-col gap-3" novalidate @submit.prevent="invite">
        <AppField v-model="inviteEmail" label="Invitar por correo" type="email" :icon="Mail" inputmode="email" placeholder="correo@ejemplo.com" :error="inviteError" hint="Tendrá que entrar en Cuadra con ese mismo correo para ver la invitación." />
        <div class="flex justify-end"><AppButton type="submit" :loading="inviting">Enviar invitación</AppButton></div>
      </form>
    </AppModal>
  </template>

  <AppCard v-else-if="!spaces.isLoading">
    <EmptyState :icon="Users" title="No encontramos este espacio" text="Puede que no seas miembro o que se haya borrado.">
      <AppButton to="/spaces">Volver a Espacios</AppButton>
    </EmptyState>
  </AppCard>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ArrowRight, Check, ChevronLeft, Mail, Palette, Plus, UserPlus, Users, X } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppCard from '../components/ui/AppCard.vue';
import AppField from '../components/ui/AppField.vue';
import AppModal from '../components/ui/AppModal.vue';
import CardArt from '../components/ui/CardArt.vue';
import Chip from '../components/ui/Chip.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import IconPicker from '../components/ui/IconPicker.vue';
import MonthPicker from '../components/ui/MonthPicker.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import Segmented from '../components/ui/Segmented.vue';
import SkinPicker from '../components/ui/SkinPicker.vue';
import UserAvatar from '../components/ui/Avatar.vue';
import ExpenseForm from '../components/ExpenseForm.vue';
import { useSpaceStore } from '../store/spaces';
import { useToast } from '../composables/useToast';
import { artByKey } from '../lib/artSets';
import { currentMonth, monthLabel, shortDate, today } from '../lib/dates';
import { iconComponent } from '../lib/icons';
import { formatMoney } from '../lib/money';
import { balances, settlements } from '../lib/split';
import { expensesOfMonth, monthSummaries, personRows, summarizeMonth } from '../lib/spaceMonths';
import type { ExpenseStatus, SharedExpense, SpaceKind } from '../types/Space';

const route = useRoute();
const spaces = useSpaceStore();
const toast = useToast();

const spaceId = computed(() => String(route.params.id));
const space = computed(() => spaces.byId(spaceId.value));
const expenses = computed(() => spaces.expenses[spaceId.value] ?? []);

watch([spaceId, space], ([id, current]) => {
  if (current && !spaces.expenses[id]) spaces.loadExpenses(id);
}, { immediate: true });

const lookOpen = ref(false);
const lookSkin = ref('');
const lookIcon = ref('');
const lookKind = ref<SpaceKind>('project');
const KIND_OPTIONS = [{ value: 'ongoing', label: 'Día a día (casa)' }, { value: 'project', label: 'Viaje o evento' }];

function openLook() {
  if (!space.value) return;
  lookSkin.value = space.value.skin ?? artByKey('space', space.value.id);
  lookIcon.value = space.value.icon ?? 'familia';
  lookKind.value = space.value.kind ?? 'project';
  lookOpen.value = true;
}

async function saveLook() {
  if (await spaces.setLook(spaceId.value, { skin: lookSkin.value, icon: lookIcon.value, kind: lookKind.value })) {
    toast.success('Diseño guardado');
    lookOpen.value = false;
  }
}

const isOngoing = computed(() => space.value?.kind === 'ongoing');
const month = ref(currentMonth());
const people = computed(() => personRows(expenses.value, space.value?.memberIds ?? []));
const months = computed(() => monthSummaries(expenses.value, space.value?.memberIds ?? []));
const monthSummary = computed(() => summarizeMonth(expenses.value, month.value, space.value?.memberIds ?? []));
const monthItems = computed(() => expensesOfMonth(expenses.value, month.value).sort((a, b) => b.date.localeCompare(a.date)));
const defaultDate = computed(() => (isOngoing.value && month.value !== currentMonth() ? `${month.value}-01` : today()));

async function setMonthStatus(from: ExpenseStatus, to: ExpenseStatus) {
  for (const expense of monthItems.value.filter(e => e.status === from)) await spaces.updateExpense(spaceId.value, { ...expense, status: to });
  toast.success(to === 'paid' ? 'Mes marcado como pagado' : 'Mes reabierto');
}

const nameOf = (id: string) => space.value?.members[id]?.name ?? 'Miembro';

const transfers = computed(() => settlements(balances(expenses.value, space.value?.memberIds ?? [])));

const COLUMNS: { status: ExpenseStatus; label: string; empty: string }[] = [
  { status: 'pending', label: 'Por pagar', empty: 'Aquí aparecen los gastos pendientes de repartir.' },
  { status: 'paid', label: 'Pagado', empty: 'Los gastos ya reembolsados.' },
  { status: 'settled', label: 'Liquidado', empty: 'Gastos cerrados y archivados.' }
];

const columns = computed(() =>
  COLUMNS.map(column => {
    const items = expenses.value.filter(e => e.status === column.status);
    return { ...column, items, total: items.reduce((sum, e) => sum + e.amountCents, 0) };
  })
);

const formOpen = ref(false);
const editing = ref<SharedExpense | null>(null);
const membersOpen = ref(false);

function openNew() {
  editing.value = null;
  formOpen.value = true;
}

function edit(expense: SharedExpense) {
  editing.value = expense;
  formOpen.value = true;
}

const dragging = ref<string | null>(null);
const dragOver = ref<ExpenseStatus | null>(null);

async function drop(status: ExpenseStatus) {
  const expense = expenses.value.find(e => e.id === dragging.value);
  dragging.value = null;
  dragOver.value = null;
  if (expense && expense.status !== status) await spaces.updateExpense(spaceId.value, { ...expense, status });
}

async function settleAll() {
  const pending = expenses.value.filter(e => e.status === 'pending');
  for (const expense of pending) await spaces.updateExpense(spaceId.value, { ...expense, status: 'paid' });
  toast.success('Gastos marcados como pagados');
}

const inviteEmail = ref('');
const inviteError = ref('');
const inviting = ref(false);

async function invite() {
  const email = inviteEmail.value.trim().toLowerCase();
  const known = space.value?.memberIds.some(id => space.value?.members[id]?.email === email);
  inviteError.value = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? 'Escribe un correo válido.'
    : known || space.value?.invitedEmails.includes(email)
      ? 'Esa persona ya es miembro o tiene una invitación pendiente.'
      : '';
  if (inviteError.value) return;

  inviting.value = true;
  const ok = await spaces.invite(spaceId.value, email);
  inviting.value = false;
  if (ok) {
    toast.success('Invitación enviada');
    inviteEmail.value = '';
  }
}
</script>
