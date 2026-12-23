<template>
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

  <AppCard class="flex flex-col gap-4">
    <div class="flex flex-col gap-1">
      <h2 class="font-display text-lg font-semibold">Reglas automáticas</h2>
      <p class="text-sm text-muted">Al importar un extracto, si la descripción contiene el texto de una regla se le pone esa categoría. Se crean solas cuando corriges una categoría al importar.</p>
    </div>
    <ul v-if="ruleStore.rules.length" class="grid gap-2 sm:grid-cols-2">
      <li v-for="rule in ruleStore.rules" :key="rule.id" class="flex items-center gap-2.5 rounded-xl border border-line px-3 py-1.5">
        <span class="min-w-0 flex-1 truncate text-sm">«{{ rule.pattern }}»</span>
        <span class="shrink-0 text-[13px] text-muted">{{ categories.byId(rule.categoryId)?.name ?? 'Sin categoría' }}</span>
        <button type="button" class="flex size-11 items-center justify-center rounded-lg text-muted hover:text-neg" :aria-label="`Borrar la regla ${rule.pattern}`" @click="ruleStore.remove(rule.id)">
          <Trash2 :size="16" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <p v-else class="text-sm text-muted">Todavía no hay reglas.</p>
    <form class="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]" novalidate @submit.prevent="addRule">
      <AppField v-model="rulePattern" label="Si la descripción contiene" placeholder="Ej. mercadona" :error="ruleError" />
      <AppSelect v-model="ruleCategory" label="Categoría" :options="categories.categories.map(c => ({ value: c.id, label: `${c.name} (${c.type === 'expense' ? 'gasto' : 'ingreso'})` }))" />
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
      <div class="modal-actions">
        <AppButton variant="ghost" @click="categoryOpen = false">Cancelar</AppButton>
        <AppButton @click="saveCategory">Guardar</AppButton>
      </div>
    </div>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Plus, Trash2 } from '@lucide/vue';
import AppButton from '@/shared/ui/AppButton.vue';
import AppCard from '@/shared/ui/AppCard.vue';
import AppField from '@/shared/ui/AppField.vue';
import AppModal from '@/shared/ui/AppModal.vue';
import AppSelect from '@/shared/ui/AppSelect.vue';
import Chip from '@/shared/ui/Chip.vue';
import IconBadge from '@/shared/ui/IconBadge.vue';
import IconPicker from '@/shared/ui/IconPicker.vue';
import { useCategoryRuleStore } from '../../store/categoryRules';
import { normalizeText } from '../../lib/statementImport';
import { useBudgetStore } from '../../store/budgets';
import { useCategoryStore } from '../../store/categories';
import { useRecurringStore } from '../../store/recurring';
import { useTransactionStore } from '../../store/transactions';
import { useToast } from '@/shared/composables/useToast';
import { iconIdFor } from '@/shared/lib/icons';
import type { Category } from '@/shared/types/Category';
import type { TransactionType } from '@/shared/types/Transaction';

const categories = useCategoryStore();
const transactions = useTransactionStore();
const budgets = useBudgetStore();
const recurring = useRecurringStore();
const toast = useToast();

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
const ruleStore = useCategoryRuleStore();
const rulePattern = ref('');
const ruleCategory = ref('');
const ruleError = ref('');

async function addRule() {
  const pattern = normalizeText(rulePattern.value);
  ruleError.value = pattern ? '' : 'Escribe el texto a buscar.';
  if (!pattern) return;
  const categoryId = ruleCategory.value || categories.categories[0]?.id;
  if (!categoryId) return;
  const existing = ruleStore.rules.find(r => r.pattern === pattern);
  if (existing) await ruleStore.update({ ...existing, categoryId });
  else await ruleStore.add({ pattern, categoryId });
  rulePattern.value = '';
}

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
</script>
