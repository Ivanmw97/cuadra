<template>
  <AppCard v-if="canChangePassword" class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Contraseña</h2>
    <form class="grid gap-4 sm:grid-cols-3" novalidate @submit.prevent="changePassword">
      <AppField v-model="currentPassword" label="Contraseña actual" type="password" autocomplete="current-password" />
      <AppField v-model="newPassword" label="Contraseña nueva" type="password" autocomplete="new-password" hint="Mínimo 8 caracteres." />
      <AppField v-model="repeatPassword" label="Repite la nueva" type="password" autocomplete="new-password" :error="passwordError" />
      <div class="sm:col-span-3"><AppButton type="submit" variant="secondary" :loading="savingPassword">Cambiar contraseña</AppButton></div>
    </form>
  </AppCard>

  <AppCard class="flex flex-col gap-3">
    <h2 class="font-display text-lg font-semibold">Cómo entras</h2>
    <p class="text-sm text-muted">
      {{ userStore.user?.providers.includes('google.com') ? 'Entras con tu cuenta de Google, así que la contraseña la gestiona Google.' : 'Entras con tu correo y contraseña.' }}
    </p>
  </AppCard>

  <AppCard class="flex flex-col gap-3">
    <h2 class="font-display text-lg font-semibold">Sesión</h2>
    <p class="text-sm text-muted">Cierra la sesión en este dispositivo. Tus datos siguen en tu cuenta.</p>
    <div><AppButton variant="secondary" :icon="LogOut" @click="signOut">Cerrar sesión</AppButton></div>
  </AppCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { LogOut } from '@lucide/vue';
import AppButton from '@/shared/ui/AppButton.vue';
import AppCard from '@/shared/ui/AppCard.vue';
import AppField from '@/shared/ui/AppField.vue';
import { useToast } from '@/shared/composables/useToast';
import { useUserStore } from '@/shared/session/user';
import { useAuth } from '../../composables/useAuth';
import { authService } from '../../services/auth';
import { errorMessage } from '@/shared/lib/errors';

const router = useRouter();
const userStore = useUserStore();
const auth = useAuth();
const toast = useToast();

const canChangePassword = computed(() => !!userStore.user?.providers.includes('password'));
const currentPassword = ref('');
const newPassword = ref('');
const repeatPassword = ref('');
const passwordError = ref('');
const savingPassword = ref(false);

async function changePassword() {
  passwordError.value = '';
  if (newPassword.value.length < 8) passwordError.value = 'La nueva contraseña debe tener al menos 8 caracteres.';
  else if (newPassword.value !== repeatPassword.value) passwordError.value = 'Las contraseñas no coinciden.';
  if (passwordError.value) return;

  savingPassword.value = true;
  try {
    await authService.changePassword(currentPassword.value, newPassword.value);
    toast.success('Contraseña cambiada');
    currentPassword.value = newPassword.value = repeatPassword.value = '';
  } catch (error) {
    passwordError.value = errorMessage(error) || 'No se pudo cambiar la contraseña.';
  } finally {
    savingPassword.value = false;
  }
}

async function signOut() {
  await auth.signOut();
  router.push('/auth');
}
</script>
