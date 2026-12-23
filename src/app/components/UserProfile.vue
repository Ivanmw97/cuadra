<template>
  <div class="flex flex-col gap-2 rounded-xl bg-hover p-3">
    <div class="flex items-center gap-3">
      <Avatar :name="displayName" :size="36" :color-index="avatarColor" :photo="avatarPhoto" :avatar-id="avatarId" />
      <div class="flex min-w-0 flex-col">
        <span class="truncate text-[13px] font-semibold text-ink">{{ displayName }}</span>
        <span class="truncate text-xs text-muted">{{ subtitle }}</span>
      </div>
    </div>
    <button
      type="button"
      class="flex min-h-11 items-center gap-2 rounded-lg px-2 text-[13px] font-medium text-muted hover:bg-surface hover:text-ink"
      @click="signOut"
    >
      <LogOut :size="16" aria-hidden="true" />
      {{ userStore.isGuestMode ? 'Salir del modo invitado' : 'Cerrar sesión' }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { LogOut } from '@lucide/vue';
import Avatar from '@/shared/ui/Avatar.vue';
import { useUserStore } from '@/shared/session/user';
import { useAuth } from '../../composables/useAuth';
import { useProfile } from '@/shared/composables/useProfile';

const router = useRouter();
const userStore = useUserStore();
const auth = useAuth();
const { displayName, avatarColor, avatarPhoto, avatarId, load } = useProfile();

const subtitle = computed(() => (userStore.isGuestMode ? 'Datos solo en este navegador' : (userStore.user?.email ?? '')));

onMounted(load);
watch(() => [userStore.user?.id, userStore.isGuestMode], load);

async function signOut() {
  if (userStore.isGuestMode) await auth.setGuestMode(false);
  else await auth.signOut();
  router.push('/auth');
}
</script>
