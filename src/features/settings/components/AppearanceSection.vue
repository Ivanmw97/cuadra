<template>
  <AppCard class="flex flex-col gap-5">
    <h2 class="font-display text-lg font-semibold">Tema</h2>
    <Segmented
      :model-value="theme.preference.value"
      label="Tema"
      :options="[{ value: 'light', label: 'Claro' }, { value: 'dark', label: 'Oscuro' }, { value: 'system', label: 'Sistema' }]"
      @update:model-value="theme.setPreference($event as ThemePreference)"
    />
    <fieldset class="flex flex-col gap-2.5">
      <legend class="text-[13px] font-medium text-ink">Color de acento</legend>
      <div class="flex flex-wrap gap-3.5 p-2">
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
    <h2 class="font-display text-lg font-semibold">Animaciones</h2>
    <label class="flex items-start gap-3 text-sm">
      <input v-model="preferences.splash" type="checkbox" class="mt-0.5 size-4 accent-(--accent)" />
      <span class="flex flex-col"><strong class="font-medium">Pantalla de bienvenida</strong><span class="text-muted">La animación que sale al abrir la app.</span></span>
    </label>
    <label class="flex items-start gap-3 text-sm">
      <input v-model="preferences.reduceMotion" type="checkbox" class="mt-0.5 size-4 accent-(--accent)" />
      <span class="flex flex-col"><strong class="font-medium">Reducir movimiento</strong><span class="text-muted">Quita casi todas las transiciones y animaciones.</span></span>
    </label>
  </AppCard>
</template>

<script setup lang="ts">
import AppCard from '@/shared/ui/AppCard.vue';
import Segmented from '@/shared/ui/Segmented.vue';
import { usePreferences } from '@/shared/composables/usePreferences';
import { ACCENTS, useTheme, type ThemePreference } from '@/shared/composables/useTheme';

const theme = useTheme();
const { preferences } = usePreferences();
</script>
