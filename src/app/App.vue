<template>
  <ToastHost />

  <Splash v-if="showSplash" :ready="ready && !dataLoading" :name="firstName" :audience="audience" @leave="splashActive = false" @done="finishSplash" />

  <div v-if="userStore.isLoading && !ready" class="flex min-h-screen items-center justify-center bg-bg" />

  <RouterView v-else-if="route.meta.bare" />

  <div v-else class="flex min-h-screen">
    <Sidebar :is-open="menuOpen" @close="menuOpen = false" />

    <div class="flex min-w-0 flex-1 flex-col">
      <div class="shell-in sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface px-4 lg:hidden">
        <button type="button" class="-ml-2 flex size-11 items-center justify-center rounded-xl text-muted hover:bg-hover" aria-label="Abrir menú" @click="menuOpen = true">
          <Menu :size="20" aria-hidden="true" />
        </button>
        <span class="flex-1 font-display text-base font-semibold">{{ route.meta.title }}</span>
        <NotificationBell />
      </div>

      <main :key="route.path" class="page mx-auto flex w-full max-w-300 flex-1 flex-col gap-6 px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Menu } from '@lucide/vue';
import NotificationBell from './components/NotificationBell.vue';
import Sidebar from './components/Sidebar.vue';
import Splash from './components/Splash.vue';
import ToastHost from '@/shared/ui/ToastHost.vue';
import { useUserStore } from '@/shared/session/user';
import { useAuth } from '../composables/useAuth';
import { useTransactionStore } from '../store/transactions';
import { useBudgetStore } from '@/features/budgets';
import { useCategoryStore } from '@/features/categories';
import { useGoalStore } from '@/features/goals';
import { useRecurringStore } from '@/features/recurring';
import { useSpaceStore } from '../store/spaces';
import { useAppData } from './composables/useAppData';
import { useToast } from '@/shared/composables/useToast';
import { useProfile } from '@/shared/composables/useProfile';
import { splashActive } from '@/shared/composables/useSplash';
import { usePreferences } from '@/shared/composables/usePreferences';

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const auth = useAuth();
const toast = useToast();
const { loadAll } = useAppData();

const { displayName } = useProfile();

const menuOpen = ref(false);
const { preferences } = usePreferences();
if (!preferences.value.splash) splashActive.value = false;
const showSplash = ref(splashActive.value);
const dataLoading = ref(true);
const firstName = computed(() => {
  const name = displayName.value.split(' ')[0];
  return name && name !== 'Invitado' ? name : '';
});

// Qué mensaje lleva la bienvenida: quien vuelve con su cuenta, quien sigue como invitado o quien llega por primera vez.
const audience = computed(() => (!ready.value ? 'pending' : userStore.user ? 'user' : userStore.isGuestMode ? 'guest' : 'new'));

function finishSplash() {
  showSplash.value = false;
}

watch(splashActive, active => document.documentElement.classList.toggle('splash-active', active), { immediate: true });
const ready = ref(false);

// Cualquier fallo de un store se avisa al usuario en vez de quedarse en silencio.
const stores = [useTransactionStore(), useBudgetStore(), useCategoryStore(), useGoalStore(), useRecurringStore(), useSpaceStore()];
for (const store of stores) {
  watch(() => store.error, message => message && toast.error(message));
}

onMounted(async () => {
  await auth.initialize();
  ready.value = true;

  if (userStore.user || userStore.isGuestMode) await loadAll();
  dataLoading.value = false;

  await router.isReady();
  if (route.path === '/') router.push(userStore.user || userStore.isGuestMode ? '/dashboard' : '/auth');
});

// Se recarga al entrar con cuenta o como invitado desde la pantalla de acceso.
// Se observan las dos fuentes por separado: un getter que devuelve un array nuevo se dispara aunque no cambie ni el id ni el modo.
watch([() => userStore.user?.id, () => userStore.isGuestMode], async ([id, guest]) => {
  if (id || guest) await loadAll();
});

watch(() => route.path, () => (menuOpen.value = false));
</script>
