<template>
  <div v-if="isOpen" class="fixed inset-0 z-30 bg-black/50 lg:hidden" @click="$emit('close')"></div>

  <aside
    :class="[
      'shell-in fixed z-40 flex h-dvh w-64 flex-col gap-6 border-r border-line bg-surface p-4 transition-transform duration-300 max-lg:pb-[max(1rem,env(safe-area-inset-bottom))] lg:sticky lg:top-0 lg:translate-x-0',
      isOpen ? 'translate-x-0' : '-translate-x-full'
    ]"
    aria-label="Barra lateral"
  >
    <div class="flex items-center gap-2.5 px-2 pt-2">
      <BrandLogo :size="32" />
      <span class="flex-1 font-display text-xl font-bold">Cuadra</span>
      <div class="max-lg:hidden"><NotificationBell /></div>
    </div>

    <nav aria-label="Principal" class="flex flex-1 flex-col gap-1 overflow-y-auto">
      <SidebarItem :icon="LayoutDashboard" label="Resumen" to="/dashboard" />
      <SidebarItem :icon="ArrowLeftRight" label="Movimientos" to="/transactions" />
      <SidebarItem :icon="Landmark" label="Cuentas" to="/accounts" />
      <SidebarItem :icon="Wallet" label="Presupuestos" to="/budgets" />
      <SidebarItem :icon="ChartColumn" label="Estadísticas" to="/stats" />
      <SidebarItem :icon="PiggyBank" label="Ahorros" to="/savings" />
      <SidebarItem :icon="Repeat" label="Gastos fijos" to="/fixed" />
      <SidebarItem :icon="CreditCard" label="Deudas" to="/debts" />
      <SidebarItem :icon="Users" label="Espacios" to="/spaces" :badge="preferences.paymentNotices ? spaces.incomingPayments.length : 0" />
      <SidebarItem :icon="Settings" label="Ajustes" to="/settings" />
    </nav>

    <UserProfile />
  </aside>
</template>

<script setup lang="ts">
import { provide } from 'vue';
import { ArrowLeftRight, ChartColumn, CreditCard, Landmark, LayoutDashboard, PiggyBank, Repeat, Settings, Users, Wallet } from '@lucide/vue';
import NotificationBell from './NotificationBell.vue';
import SidebarItem from './SidebarItem.vue';
import UserProfile from './UserProfile.vue';
import BrandLogo from '@/shared/ui/BrandLogo.vue';

import { useSpaceStore } from '@/features/spaces';
import { usePreferences } from '@/shared/composables/usePreferences';

defineProps<{ isOpen: boolean }>();
const spaces = useSpaceStore();
const { preferences } = usePreferences();
const emit = defineEmits<{ (e: 'close'): void }>();

provide('closeSidebar', () => emit('close'));
</script>
