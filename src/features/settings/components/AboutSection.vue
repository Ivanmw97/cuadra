<template>
  <AppCard class="flex items-start gap-3">
    <Landmark :size="20" class="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
    <div class="flex flex-1 flex-col gap-1">
      <div class="flex items-center gap-2"><h2 class="font-display text-lg font-semibold">Conectar con tu banco</h2><Chip tone="neutral">Próximamente</Chip></div>
      <p class="text-sm text-muted">Importar movimientos automáticamente desde tu banco. Lo estamos preparando.</p>
    </div>
  </AppCard>

  <AppCard class="flex flex-col gap-3">
    <h2 class="font-display text-lg font-semibold">Acerca de Cuadra</h2>
    <dl class="grid gap-3 sm:grid-cols-2">
      <div class="flex flex-col gap-0.5 rounded-xl border border-line px-4 py-3"><dt class="text-xs text-muted">Versión</dt><dd class="font-semibold tabular-nums">{{ version }}</dd></div>
      <div class="flex flex-col gap-0.5 rounded-xl border border-line px-4 py-3"><dt class="text-xs text-muted">Dónde se guardan tus datos</dt><dd class="font-semibold">{{ userStore.isGuestMode ? 'Solo en este navegador' : 'En tu cuenta, en la nube' }}</dd></div>
    </dl>
  </AppCard>
</template>

<script setup lang="ts">
import { Landmark } from '@lucide/vue';
import AppCard from '@/shared/ui/AppCard.vue';
import Chip from '@/shared/ui/Chip.vue';
import { useUserStore } from '@/shared/session/user';
import pkg from '../../../../package.json';

const userStore = useUserStore();
const version = pkg.version;
</script>
