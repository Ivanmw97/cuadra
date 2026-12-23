<template>
  <PageHeader title="Ajustes" subtitle="Tu perfil, la apariencia, tus preferencias y tus datos." />

  <div class="grid items-start gap-5 md:grid-cols-[200px_1fr]">
    <nav aria-label="Secciones de ajustes" class="-mx-1 flex gap-1 overflow-x-auto px-1 md:sticky md:top-6 md:mx-0 md:flex-col md:overflow-visible md:px-0">
      <button
        v-for="item in visibleSections"
        :key="item.id"
        type="button"
        :aria-current="current === item.id ? 'page' : undefined"
        :class="[
          'flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl px-3.5 text-sm font-medium transition',
          current === item.id ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-hover hover:text-ink'
        ]"
        @click="select(item.id)"
      >
        <component :is="item.icon" :size="16" aria-hidden="true" />
        {{ item.label }}
      </button>
    </nav>

    <div class="flex min-w-0 flex-col gap-4">
      <component :is="active.component" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Bell, Database, Info, Palette, Shield, Tags, UserRound } from '@lucide/vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import AboutSection from '../components/settings/AboutSection.vue';
import AppearanceSection from '../components/settings/AppearanceSection.vue';
import CategoriesSection from '../components/settings/CategoriesSection.vue';
import DataSection from '../components/settings/DataSection.vue';
import PreferencesSection from '../components/settings/PreferencesSection.vue';
import ProfileSection from '../components/settings/ProfileSection.vue';
import SecuritySection from '../components/settings/SecuritySection.vue';
import { useUserStore } from '@/shared/session/user';

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();

const SECTIONS = [
  { id: 'perfil', label: 'Perfil', icon: UserRound, component: ProfileSection },
  { id: 'apariencia', label: 'Apariencia', icon: Palette, component: AppearanceSection },
  { id: 'preferencias', label: 'Preferencias', icon: Bell, component: PreferencesSection },
  { id: 'categorias', label: 'Categorías', icon: Tags, component: CategoriesSection },
  { id: 'seguridad', label: 'Seguridad', icon: Shield, component: SecuritySection, accountOnly: true },
  { id: 'datos', label: 'Datos', icon: Database, component: DataSection },
  { id: 'acerca', label: 'Acerca de', icon: Info, component: AboutSection }
];

const visibleSections = computed(() => SECTIONS.filter(s => !s.accountOnly || !userStore.isGuestMode));
const current = computed(() => visibleSections.value.find(s => s.id === route.query.seccion)?.id ?? 'perfil');
const active = computed(() => visibleSections.value.find(s => s.id === current.value) ?? visibleSections.value[0]);

function select(id: string) {
  router.replace({ query: { ...route.query, seccion: id } });
}
</script>
