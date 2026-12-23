<template>
  <div v-if="visible" class="flex flex-wrap items-center gap-2">
    <Segmented v-model="scope" label="Origen de los movimientos" :options="SCOPE_OPTIONS" @update:model-value="scopeSpace = ''" />
    <AppSelect
      v-if="scope === 'spaces' && spaces.spaces.length > 1"
      v-model="scopeSpace"
      label="Espacio"
      hide-label
      :options="[{ value: '', label: 'Todos los espacios' }, ...spaces.spaces.map(s => ({ value: s.id, label: s.name }))]"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Segmented from '@/shared/ui/Segmented.vue';
import AppSelect from '@/shared/ui/AppSelect.vue';
import { useScope, SCOPE_OPTIONS } from '../composables/useScope';
import { useSpaceStore } from '@/features/spaces';
import { useTransactionStore } from '../store/transactions';

const { scope, scopeSpace } = useScope();
const spaces = useSpaceStore();
const transactions = useTransactionStore();

const visible = computed(() => transactions.transactions.some(t => t.spaceId));
</script>
