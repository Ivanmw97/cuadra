<template>
  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Qué ver al abrir la app</h2>
    <Segmented :model-value="defaultScope" label="Origen por defecto" :options="SCOPE_OPTIONS" @update:model-value="setDefault($event as Scope)" />
    <p class="text-sm text-muted">El Resumen, Movimientos y Estadísticas empiezan mostrando todo, solo lo personal o solo lo de espacios. Puedes cambiarlo en cada pantalla.</p>
  </AppCard>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Avisos</h2>
    <label class="flex items-start gap-3 text-sm">
      <input v-model="preferences.paymentNotices" type="checkbox" class="mt-0.5 size-4 accent-(--accent)" />
      <span class="flex flex-col"><strong class="font-medium">Avisos de pagos de espacios</strong><span class="text-muted">Cuando alguien te dice que te ha pagado, sale un aviso en el Resumen y un contador en el menú.</span></span>
    </label>
  </AppCard>

  <AppCard class="flex items-start gap-3">
    <LayoutDashboard :size="20" class="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
    <div class="flex flex-1 flex-col gap-2">
      <h2 class="font-display text-lg font-semibold">Ordenar el Resumen</h2>
      <p class="text-sm text-muted">Elige qué tarjetas ves y en qué orden desde el botón «Personalizar» del Resumen.</p>
      <div><AppButton variant="secondary" @click="router.push('/')">Ir al Resumen</AppButton></div>
    </div>
  </AppCard>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { LayoutDashboard } from '@lucide/vue';
import AppButton from '@/shared/ui/AppButton.vue';
import AppCard from '@/shared/ui/AppCard.vue';
import Segmented from '@/shared/ui/Segmented.vue';
import { usePreferences } from '@/shared/composables/usePreferences';
import { SCOPE_OPTIONS, useScope, type Scope } from '../../../composables/useScope';

const router = useRouter();
const { defaultScope, setDefault } = useScope();
const { preferences } = usePreferences();
</script>
