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
    <fieldset class="flex flex-col gap-2.5">
      <legend class="text-[13px] font-medium text-ink">Color de acento</legend>
      <div class="flex flex-wrap gap-2.5">
        <button
          v-for="option in ACCENTS"
          :key="option.id"
          type="button"
          :aria-pressed="theme.accent.value === option.id"
          :aria-label="option.name"
          :title="option.name"
          :class="['size-11 rounded-full ring-2 ring-offset-2 ring-offset-surface transition', theme.accent.value === option.id ? 'ring-ink' : 'ring-transparent hover:ring-line']"
          :style="{ backgroundColor: option.swatch }"
          @click="theme.setAccent(option.id)"
        />
      </div>
    </fieldset>
  </AppCard>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Espacios y gastos compartidos</h2>
    <Segmented :model-value="defaultScope" label="Qué ver al abrir la app" :options="SCOPE_OPTIONS" @update:model-value="setDefault($event as Scope)" />
    <p class="text-sm text-muted">Elige si el Resumen, Movimientos y Estadísticas empiezan mostrando todo, solo lo personal o solo lo de espacios. Puedes cambiarlo en cada pantalla.</p>
  </AppCard>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Categorías</h2>
    <ul class="grid gap-2 sm:grid-cols-2">
      <li v-for="category in categories.categories" :key="category.id" class="flex items-center gap-2.5 rounded-xl border border-line px-3 py-1.5">
        <button type="button" class="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-left" :aria-label="`Cambiar el icono de ${category.name}`" @click="openCategory(category)">
          <IconBadge :icon="iconIdFor(category)" :color="category.color" />
          <span class="flex-1 truncate text-sm">{{ category.name }}</span>
        </button>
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

  <AppModal v-model="categoryOpen" :title="`Icono y color de ${editingCategory?.name ?? ''}`">
    <div class="flex flex-col gap-4">
      <IconPicker v-model="categoryIcon" />
      <fieldset class="flex flex-col gap-2">
        <legend class="text-[13px] font-medium text-ink">Color</legend>
        <div class="flex flex-wrap gap-2.5">
          <button
            v-for="index in 8"
            :key="index"
            type="button"
            :aria-pressed="categoryColor === index - 1"
            :aria-label="`Color ${index}`"
            :class="['size-9 rounded-full ring-2 ring-offset-2 ring-offset-surface transition', categoryColor === index - 1 ? 'ring-ink' : 'ring-transparent hover:ring-line']"
            :style="{ background: `var(--cat-${index - 1})` }"
            @click="categoryColor = index - 1"
          />
        </div>
      </fieldset>
      <div class="flex justify-end gap-2.5">
        <AppButton variant="ghost" @click="categoryOpen = false">Cancelar</AppButton>
        <AppButton @click="saveCategory">Guardar</AppButton>
      </div>
    </div>
  </AppModal>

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
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Download, Landmark, Plus, Trash2, Upload } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppCard from '../components/ui/AppCard.vue';
import AppModal from '../components/ui/AppModal.vue';
import AppField from '../components/ui/AppField.vue';
import AppSelect from '../components/ui/AppSelect.vue';
import IconBadge from '../components/ui/IconBadge.vue';
import IconPicker from '../components/ui/IconPicker.vue';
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
import { SCOPE_OPTIONS, useScope, type Scope } from '../composables/useScope';
import { ACCENTS, useTheme, type ThemePreference } from '../composables/useTheme';
import { useToast } from '../composables/useToast';
import { buildBackup, parseBackup } from '../lib/backup';
import { wipePersonalData } from '../lib/wipe';
import { useAppData } from '../composables/useAppData';
import { today } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { iconIdFor } from '../lib/icons';
import { download } from '../lib/export';
import type { Category } from '../types/Category';
import type { TransactionType } from '../types/Transaction';

const router = useRouter();
const { defaultScope, setDefault } = useScope();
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

const editingCategory = ref<Category | null>(null);
const categoryIcon = ref('');
const categoryColor = ref(0);
const categoryOpen = computed({
  get: () => !!editingCategory.value,
  set: open => {
    if (!open) editingCategory.value = null;
  }
});

function openCategory(category: Category) {
  editingCategory.value = category;
  categoryIcon.value = iconIdFor(category);
  categoryColor.value = category.color;
}

async function saveCategory() {
  if (!editingCategory.value) return;
  if (await categories.update({ ...editingCategory.value, icon: categoryIcon.value, color: categoryColor.value })) {
    toast.success('Categoría actualizada');
    editingCategory.value = null;
  }
}

async function removeCategory(category: Category) {
  const inUse = transactions.transactions.some(t => t.categoryId === category.id) || budgets.budgets.some(b => b.categoryId === category.id) || recurring.rules.some(r => r.categoryId === category.id);
  if (inUse) {
    toast.error(`«${category.name}» tiene movimientos o presupuestos asociados y no se puede borrar.`);
    return;
  }
  if (await categories.remove(category.id)) toast.success('Categoría borrada');
}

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
