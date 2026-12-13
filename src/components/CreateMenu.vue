<template>
  <div ref="root" class="relative">
    <AppButton block :icon="Plus" aria-haspopup="menu" :aria-expanded="open" @click="open = !open">Crear</AppButton>

    <Transition name="menu">
      <ul v-if="open" role="menu" class="absolute inset-x-0 top-full z-30 mt-2 flex flex-col gap-0.5 rounded-2xl border border-line bg-surface p-1.5 shadow-lg">
        <li v-for="item in items" :key="item.to" role="none">
          <button type="button" role="menuitem" class="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-ink hover:bg-hover" @click="go(item.to)">
            <component :is="item.icon" :size="18" class="text-accent" aria-hidden="true" />
            <span>{{ item.label }}</span>
          </button>
        </li>
      </ul>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { inject, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowLeftRight, CreditCard, PiggyBank, Plus, Users, Wallet } from '@lucide/vue';
import AppButton from './ui/AppButton.vue';

const router = useRouter();
const closeSidebar = inject<(() => void) | undefined>('closeSidebar');

const open = ref(false);
const root = ref<HTMLElement>();

const items = [
  { label: 'Movimiento', to: '/transactions', icon: ArrowLeftRight },
  { label: 'Presupuesto', to: '/budgets', icon: Wallet },
  { label: 'Meta de ahorro', to: '/savings', icon: PiggyBank },
  { label: 'Deuda o tarjeta', to: '/debts', icon: CreditCard },
  { label: 'Espacio compartido', to: '/spaces', icon: Users }
];

function go(path: string) {
  open.value = false;
  closeSidebar?.();
  router.push({ path, query: { new: '1' } });
}

const onPointer = (event: PointerEvent) => {
  if (!root.value?.contains(event.target as Node)) open.value = false;
};
const onKey = (event: KeyboardEvent) => {
  if (event.key === 'Escape') open.value = false;
};

onMounted(() => {
  document.addEventListener('pointerdown', onPointer);
  document.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointer);
  document.removeEventListener('keydown', onKey);
});
</script>

<style scoped>
.menu-enter-active, .menu-leave-active { transition: opacity 0.18s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1); }
.menu-enter-from, .menu-leave-to { opacity: 0; transform: translateY(-6px) scale(0.98); }
</style>
