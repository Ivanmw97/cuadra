<template>
  <div class="flex flex-col gap-3">
    <AppSelect v-model="spaceId" label="¿Es un pago de alguien de un espacio?" :options="spaceOptions" />
    <AppSelect v-if="spaceId" v-model="personId" label="¿Quién te paga?" :options="personOptions" />
    <p v-if="spaceId && personId" class="-mt-1 text-xs text-muted">Entra en tu cuenta y se descuenta de lo que esa persona te debe en el espacio. No cuenta como ingreso.</p>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import AppSelect from '@/shared/ui/AppSelect.vue';
import { useSpaceStore } from '../store/spaces';
import { useUserStore } from '@/shared/session/user';

const spaceId = defineModel<string>('space', { default: '' });
const personId = defineModel<string>('person', { default: '' });

const spaces = useSpaceStore();
const userStore = useUserStore();

const spaceOptions = computed(() => [{ value: '', label: 'No, es un ingreso normal' }, ...spaces.spaces.map(s => ({ value: s.id, label: s.name }))]);
const personOptions = computed(() => {
  const space = spaces.byId(spaceId.value);
  return (space?.memberIds ?? []).filter(id => id !== userStore.user?.id).map(id => ({ value: id, label: space?.members[id]?.name ?? 'Miembro' }));
});

watch(spaceId, () => {
  personId.value = personOptions.value[0]?.value ?? '';
});
</script>
