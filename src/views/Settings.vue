<template>
  <PageHeader title="Ajustes" subtitle="Tu cuenta, la apariencia y tus datos." />

  <AppCard v-if="userStore.isGuestMode" class="flex flex-col gap-3 border-accent/30! bg-accent-soft!">
    <h2 class="font-display text-lg font-semibold">Estás usando Cuadra como invitado</h2>
    <p class="text-sm">Tus datos solo existen en este navegador: si lo limpias o cambias de dispositivo, se pierden. Con una cuenta se guardan en la nube y los tienes en todos tus dispositivos.</p>
    <div class="flex flex-wrap gap-2.5">
      <AppButton @click="createAccount">Crear una cuenta</AppButton>
      <AppButton variant="secondary" :icon="Download" @click="exportBackup">Descargar copia de seguridad</AppButton>
    </div>
  </AppCard>

  <AppCard v-else class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Perfil</h2>
    <form class="grid gap-4 sm:grid-cols-2" novalidate @submit.prevent="saveProfile">
      <AppField v-model="firstName" label="Nombre" autocomplete="given-name" />
      <AppField v-model="lastName" label="Apellidos" autocomplete="family-name" />
      <AppField :model-value="userStore.user?.email ?? ''" label="Correo electrónico" disabled hint="El correo no se puede cambiar." />
      <div class="flex items-end"><AppButton type="submit" :loading="savingProfile">Guardar perfil</AppButton></div>
    </form>
  </AppCard>

  <AppCard v-if="canChangePassword" class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Contraseña</h2>
    <form class="grid gap-4 sm:grid-cols-3" novalidate @submit.prevent="changePassword">
      <AppField v-model="currentPassword" label="Contraseña actual" type="password" autocomplete="current-password" />
      <AppField v-model="newPassword" label="Contraseña nueva" type="password" autocomplete="new-password" hint="Mínimo 8 caracteres." />
      <AppField v-model="repeatPassword" label="Repite la nueva" type="password" autocomplete="new-password" :error="passwordError" />
      <div class="sm:col-span-3"><AppButton type="submit" variant="secondary" :loading="savingPassword">Cambiar contraseña</AppButton></div>
    </form>
  </AppCard>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Apariencia</h2>
    <Segmented
      :model-value="theme.preference.value"
      label="Tema"
      :options="[{ value: 'light', label: 'Claro' }, { value: 'dark', label: 'Oscuro' }, { value: 'system', label: 'Sistema' }]"
      @update:model-value="theme.setPreference($event as ThemePreference)"
    />
  </AppCard>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Categorías</h2>
    <ul class="grid gap-2 sm:grid-cols-2">
      <li v-for="category in categories.categories" :key="category.id" class="flex items-center gap-2.5 rounded-xl border border-line px-3 py-1.5">
        <CategoryDot :color="category.color" />
        <span class="flex-1 truncate text-sm">{{ category.name }}</span>
        <Chip tone="neutral">{{ category.type === 'expense' ? 'Gasto' : 'Ingreso' }}</Chip>
        <button type="button" class="flex size-11 items-center justify-center rounded-lg text-muted hover:text-neg" :aria-label="`Borrar ${category.name}`" @click="removeCategory(category)">
          <Trash2 :size="16" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <form class="grid items-end gap-3 sm:grid-cols-[1fr_auto_auto]" novalidate @submit.prevent="addCategory">
      <AppField v-model="newCategory" label="Nueva categoría" placeholder="Ej. Mascotas" :error="categoryError" />
      <AppSelect v-model="newCategoryType" label="Tipo" :options="[{ value: 'expense', label: 'Gasto' }, { value: 'income', label: 'Ingreso' }]" />
      <AppButton type="submit" variant="secondary" :icon="Plus">Añadir</AppButton>
    </form>
  </AppCard>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Pagos recurrentes</h2>
    <p class="text-sm text-muted">Se añaden solos como movimientos cuando llega su fecha, la próxima vez que abras Cuadra.</p>
    <ul v-if="recurring.rules.length" class="flex flex-col divide-y divide-line">
      <li v-for="rule in recurring.rules" :key="rule.id" class="flex flex-wrap items-center gap-3 py-2.5 text-sm">
        <Repeat :size="16" class="text-muted" aria-hidden="true" />
        <span class="min-w-32 flex-1 truncate font-medium">{{ rule.description }}</span>
        <span class="text-muted">{{ frequencyLabel[rule.frequency] }} · próximo {{ shortDate(rule.nextDate) }}</span>
        <span class="tabular-nums font-medium">{{ rule.type === 'income' ? '+' : '−' }}{{ formatMoney(rule.amountCents) }}</span>
        <AppButton variant="ghost" @click="toggleRule(rule)">{{ rule.active ? 'Pausar' : 'Reanudar' }}</AppButton>
        <button type="button" class="flex size-11 items-center justify-center rounded-lg text-muted hover:text-neg" :aria-label="`Borrar ${rule.description}`" @click="removeRule(rule)">
          <Trash2 :size="16" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <form class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" novalidate @submit.prevent="addRule">
      <AppField v-model="ruleDescription" label="Descripción" placeholder="Ej. Alquiler" :error="ruleErrors.description" />
      <AppField v-model="ruleAmount" label="Importe (€)" inputmode="decimal" placeholder="0,00" :error="ruleErrors.amount" />
      <AppSelect v-model="ruleType" label="Tipo" :options="[{ value: 'expense', label: 'Gasto' }, { value: 'income', label: 'Ingreso' }]" />
      <AppSelect v-model="ruleCategory" label="Categoría" :options="ruleCategoryOptions" />
      <AppSelect v-if="ruleType === 'expense' && cards.length" v-model="rulePayWith" label="Pagar con" :options="payOptions" />
      <AppSelect v-model="ruleFrequency" label="Frecuencia" :options="[{ value: 'weekly', label: 'Cada semana' }, { value: 'monthly', label: 'Cada mes' }, { value: 'yearly', label: 'Cada año' }]" />
      <AppField v-model="ruleDate" label="Primera fecha" type="date" />
      <div class="sm:col-span-2 lg:col-span-3"><AppButton type="submit" variant="secondary" :icon="Plus">Añadir pago recurrente</AppButton></div>
    </form>
  </AppCard>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Tus datos</h2>
    <p class="text-sm text-muted">Descarga una copia completa o restáurala en otra cuenta. Al importar se añaden los datos a los que ya tienes.</p>
    <div class="flex flex-wrap gap-2.5">
      <AppButton variant="secondary" :icon="Download" @click="exportBackup">Descargar copia (JSON)</AppButton>
      <AppButton variant="secondary" :icon="Upload" :loading="importing" @click="fileInput?.click()">Importar copia</AppButton>
      <input ref="fileInput" type="file" accept="application/json,.json" class="hidden" @change="importBackup" />
    </div>
  </AppCard>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Borrar todos los datos</h2>
    <p class="text-sm text-muted">Elimina movimientos, presupuestos, categorías, pagos recurrentes, ahorros y deudas. Tu cuenta y tus espacios compartidos no se tocan.</p>
    <div><AppButton variant="danger" :icon="Trash2" @click="openWipe">Borrar todos los datos</AppButton></div>
  </AppCard>

  <AppModal v-model="wipeOpen" title="¿Borrar todos tus datos?">
    <p class="text-sm text-muted">Se eliminarán para siempre todos tus movimientos, presupuestos, categorías, pagos recurrentes, ahorros y deudas. No se puede deshacer. Si quieres conservarlos, descarga antes una copia.</p>
    <label class="flex items-start gap-2.5 text-sm">
      <input v-model="wipeConfirmed" type="checkbox" class="mt-0.5 size-4 accent-(--accent)" />
      <span>Estoy seguro: entiendo que se borrarán para siempre y no se podrán recuperar.</span>
    </label>
    <div class="flex justify-end gap-2.5">
      <AppButton variant="ghost" @click="wipeOpen = false">Cancelar</AppButton>
      <AppButton variant="danger" :icon="Trash2" :disabled="!wipeConfirmed" :loading="wiping" @click="wipeAll">Borrar todo</AppButton>
    </div>
  </AppModal>

  <AppCard class="flex items-start gap-3">
    <Landmark :size="20" class="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
    <div class="flex flex-1 flex-col gap-1">
      <div class="flex items-center gap-2"><h2 class="font-display text-lg font-semibold">Conectar con tu banco</h2><Chip tone="neutral">Próximamente</Chip></div>
      <p class="text-sm text-muted">Importar movimientos automáticamente desde tu banco. Lo estamos preparando.</p>
    </div>
  </AppCard>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Download, Landmark, Plus, Repeat, Trash2, Upload } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppCard from '../components/ui/AppCard.vue';
import AppModal from '../components/ui/AppModal.vue';
import AppField from '../components/ui/AppField.vue';
import AppSelect from '../components/ui/AppSelect.vue';
import CategoryDot from '../components/ui/CategoryDot.vue';
import Chip from '../components/ui/Chip.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import Segmented from '../components/ui/Segmented.vue';
import { useBudgetStore } from '../store/budgets';
import { useCategoryStore } from '../store/categories';
import { useDebtStore } from '../store/debts';
import { useGoalStore } from '../store/goals';
import { useRecurringStore } from '../store/recurring';
import { useTransactionStore } from '../store/transactions';
import { useUserStore } from '../store/user';
import { authService } from '../services/auth';
import { useProfile } from '../composables/useProfile';
import { useTheme, type ThemePreference } from '../composables/useTheme';
import { useToast } from '../composables/useToast';
import { buildBackup, parseBackup } from '../lib/backup';
import { wipePersonalData } from '../lib/wipe';
import { ACCOUNT, usePayWith } from '../composables/usePayWith';
import { useAppData } from '../composables/useAppData';
import { today, shortDate } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { download } from '../lib/export';
import { formatMoney, parseMoney } from '../lib/money';
import type { Category } from '../types/Category';
import type { Frequency, RecurringRule } from '../types/Recurring';
import type { TransactionType } from '../types/Transaction';

const router = useRouter();
const userStore = useUserStore();
const categories = useCategoryStore();
const transactions = useTransactionStore();
const budgets = useBudgetStore();
const goals = useGoalStore();
const debts = useDebtStore();
const recurring = useRecurringStore();
const theme = useTheme();
const toast = useToast();
const { profile, load, save } = useProfile();

const frequencyLabel: Record<Frequency, string> = { weekly: 'Cada semana', monthly: 'Cada mes', yearly: 'Cada año' };

const firstName = ref('');
const lastName = ref('');
const savingProfile = ref(false);

load().then(() => {
  firstName.value = profile.value?.first_name ?? '';
  lastName.value = profile.value?.last_name ?? '';
});

async function saveProfile() {
  savingProfile.value = true;
  try {
    await save({ first_name: firstName.value.trim() || null, last_name: lastName.value.trim() || null });
    toast.success('Perfil guardado');
  } catch (error) {
    toast.error(errorMessage(error) || 'No se pudo guardar el perfil');
  } finally {
    savingProfile.value = false;
  }
}

const canChangePassword = computed(() => !!userStore.user?.providers.includes('password'));
const currentPassword = ref('');
const newPassword = ref('');
const repeatPassword = ref('');
const passwordError = ref('');
const savingPassword = ref(false);

async function changePassword() {
  passwordError.value = '';
  if (newPassword.value.length < 8) passwordError.value = 'La nueva contraseña debe tener al menos 8 caracteres.';
  else if (newPassword.value !== repeatPassword.value) passwordError.value = 'Las contraseñas no coinciden.';
  if (passwordError.value) return;

  savingPassword.value = true;
  try {
    await authService.changePassword(currentPassword.value, newPassword.value);
    toast.success('Contraseña cambiada');
    currentPassword.value = newPassword.value = repeatPassword.value = '';
  } catch (error) {
    passwordError.value = errorMessage(error) || 'No se pudo cambiar la contraseña.';
  } finally {
    savingPassword.value = false;
  }
}

async function createAccount() {
  await userStore.setGuestMode(false);
  router.push('/auth');
}

const newCategory = ref('');
const newCategoryType = ref<TransactionType>('expense');
const categoryError = ref('');

async function addCategory() {
  const name = newCategory.value.trim();
  const duplicate = categories.categories.some(c => c.type === newCategoryType.value && c.name.toLowerCase() === name.toLowerCase());
  categoryError.value = !name ? 'Escribe un nombre.' : duplicate ? 'Ya existe una categoría con ese nombre.' : '';
  if (categoryError.value) return;

  const created = await categories.add({ name, type: newCategoryType.value, color: categories.categories.length % 8 });
  if (created) newCategory.value = '';
}

async function removeCategory(category: Category) {
  const inUse = transactions.transactions.some(t => t.categoryId === category.id) || budgets.budgets.some(b => b.categoryId === category.id) || recurring.rules.some(r => r.categoryId === category.id);
  if (inUse) {
    toast.error(`«${category.name}» tiene movimientos o presupuestos asociados y no se puede borrar.`);
    return;
  }
  if (await categories.remove(category.id)) toast.success('Categoría borrada');
}

const ruleDescription = ref('');
const ruleAmount = ref('');
const { cards, options: payOptions, cardIdOf } = usePayWith();
const rulePayWith = ref(ACCOUNT);
const ruleType = ref<TransactionType>('expense');
const ruleCategory = ref('');
const ruleFrequency = ref<Frequency>('monthly');
const ruleDate = ref(today());
const ruleErrors = reactive({ description: '', amount: '' });

const ruleCategoryOptions = computed(() => categories.ofType(ruleType.value).map(c => ({ value: c.id, label: c.name })));
watch([ruleCategoryOptions], () => {
  if (!ruleCategoryOptions.value.some(o => o.value === ruleCategory.value)) ruleCategory.value = ruleCategoryOptions.value[0]?.value ?? '';
}, { immediate: true });

async function addRule() {
  const cents = parseMoney(ruleAmount.value);
  ruleErrors.description = ruleDescription.value.trim() ? '' : 'Añade una descripción.';
  ruleErrors.amount = cents && cents > 0 ? '' : 'Escribe un importe mayor que 0.';
  if (ruleErrors.description || ruleErrors.amount || !cents || !ruleDate.value) return;

  const created = await recurring.add({
    type: ruleType.value,
    description: ruleDescription.value.trim(),
    categoryId: ruleCategory.value,
    amountCents: cents,
    frequency: ruleFrequency.value,
    nextDate: ruleDate.value,
    active: true,
    ...(ruleType.value === 'expense' ? cardIdOf(rulePayWith.value) : {})
  });
  if (!created) return;

  toast.success('Pago recurrente añadido');
  ruleDescription.value = ruleAmount.value = '';
  // Si la primera fecha ya pasó, se generan ya los movimientos que tocaban.
  await recurring.applyDue();
}

const toggleRule = (rule: RecurringRule) => recurring.update({ ...rule, active: !rule.active });
const removeRule = (rule: RecurringRule) => recurring.remove(rule.id);

const fileInput = ref<HTMLInputElement>();
const importing = ref(false);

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
</script>
