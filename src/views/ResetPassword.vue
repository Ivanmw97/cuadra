<template>
  <main class="flex min-h-screen items-center justify-center px-4 py-10">
    <div class="flex w-full max-w-md flex-col gap-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">
      <div class="flex items-center gap-2.5">
        <BrandLogo :size="32" />
        <span class="font-display text-xl font-bold">Cuadra</span>
      </div>

      <template v-if="success">
        <div class="flex flex-col gap-2">
          <h1 class="font-display text-2xl font-bold">Contraseña cambiada</h1>
          <p class="text-sm text-muted">Ya puedes entrar con tu nueva contraseña.</p>
        </div>
        <AppButton block to="/auth">Ir a entrar</AppButton>
      </template>

      <template v-else-if="invalidLink">
        <div class="flex flex-col gap-2">
          <h1 class="font-display text-2xl font-bold">Enlace no válido</h1>
          <p class="text-sm text-muted">El enlace ha caducado o ya se usó. Pide uno nuevo desde la pantalla de entrada.</p>
        </div>
        <AppButton block to="/auth">Volver a entrar</AppButton>
      </template>

      <template v-else>
        <div class="flex flex-col gap-1">
          <h1 class="font-display text-2xl font-bold">Elige una contraseña nueva</h1>
          <p v-if="linkEmail" class="text-sm text-muted">Para {{ linkEmail }}</p>
        </div>

        <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
          <AppField v-model="password" label="Contraseña nueva" type="password" :icon="Lock" autocomplete="new-password" hint="Mínimo 8 caracteres." />
          <AppField v-model="confirm" label="Repite la contraseña" type="password" :icon="Lock" autocomplete="new-password" :error="mismatch" />

          <p v-if="error" role="alert" class="rounded-xl bg-neg-soft px-3.5 py-2.5 text-sm text-neg">{{ error }}</p>

          <AppButton type="submit" block :loading="loading" :disabled="!canSubmit">Cambiar contraseña</AppButton>
        </form>
      </template>
    </div>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Lock } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppField from '../components/ui/AppField.vue';
import BrandLogo from '../components/ui/BrandLogo.vue';
import { authService } from '../services/auth';
import { errorMessage } from '../lib/errors';

const route = useRoute();
const oobCode = typeof route.query.oobCode === 'string' ? route.query.oobCode : '';

const password = ref('');
const confirm = ref('');
const loading = ref(false);
const error = ref('');
const success = ref(false);
const invalidLink = ref(false);
const linkEmail = ref('');

const mismatch = computed(() => (confirm.value && confirm.value !== password.value ? 'Las contraseñas no coinciden.' : ''));
const canSubmit = computed(() => password.value.length >= 8 && password.value === confirm.value);

onMounted(async () => {
  try {
    if (!oobCode) throw new Error('missing code');
    linkEmail.value = await authService.verifyResetCode(oobCode);
  } catch {
    invalidLink.value = true;
  }
});

async function submit() {
  if (!canSubmit.value) return;
  loading.value = true;
  error.value = '';
  try {
    await authService.confirmPasswordReset(oobCode, password.value);
    success.value = true;
  } catch (e) {
    error.value = errorMessage(e) || 'No se pudo cambiar la contraseña.';
  } finally {
    loading.value = false;
  }
}
</script>
