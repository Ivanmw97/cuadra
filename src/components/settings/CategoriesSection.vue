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
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Plus, Trash2 } from '@lucide/vue';
import AppButton from '../ui/AppButton.vue';
import AppCard from '../ui/AppCard.vue';
import AppField from '../ui/AppField.vue';
import AppModal from '../ui/AppModal.vue';
import AppSelect from '../ui/AppSelect.vue';
import Chip from '../ui/Chip.vue';
import IconBadge from '../ui/IconBadge.vue';
import IconPicker from '../ui/IconPicker.vue';
import { useBudgetStore } from '../../store/budgets';
import { useCategoryStore } from '../../store/categories';
import { useRecurringStore } from '../../store/recurring';
import { useTransactionStore } from '../../store/transactions';
import { useToast } from '../../composables/useToast';
import { iconIdFor } from '../../lib/icons';
import type { Category } from '../../types/Category';
import type { TransactionType } from '../../types/Transaction';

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
