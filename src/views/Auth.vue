<template>
  <div class="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
    <section class="flex flex-col justify-between gap-10 bg-accent px-8 py-10 text-on-accent max-lg:hidden">
      <div class="flex items-center gap-2.5">
        <BrandLogo :size="36" />
        <span class="font-display text-2xl font-bold">Cuadra</span>
      </div>
      <div class="flex max-w-md flex-col gap-4">
        <h1 class="font-display text-4xl font-bold leading-tight">Tus cuentas, claras y al día.</h1>
        <p class="text-base opacity-85">Controla gastos y presupuestos, y reparte lo compartido sin hacer cuentas a mano.</p>
      </div>
      <ul class="flex flex-col gap-2 text-sm opacity-90">
        <li class="flex items-center gap-2"><Check :size="16" aria-hidden="true" /> Gratis y sin anuncios</li>
        <li class="flex items-center gap-2"><Check :size="16" aria-hidden="true" /> Tus datos solo los ves tú</li>
        <li class="flex items-center gap-2"><Check :size="16" aria-hidden="true" /> Funciona sin conexión</li>
      </ul>
    </section>

    <main class="flex items-center justify-center px-4 py-10">
      <div class="flex w-full max-w-md flex-col gap-6">
        <div class="flex items-center gap-2.5 lg:hidden">
          <BrandLogo :size="32" />
          <span class="font-display text-xl font-bold">Cuadra</span>
        </div>

        <div class="flex flex-col gap-1">
          <h2 class="font-display text-2xl font-bold">{{ mode === 'signin' ? 'Bienvenido de nuevo' : 'Crea tu cuenta' }}</h2>
          <p class="text-sm text-muted">{{ mode === 'signin' ? 'Entra para ver tus cuentas.' : 'Te lleva menos de un minuto.' }}</p>
        </div>

        <Segmented v-model="mode" label="Entrar o registrarse" :options="[{ value: 'signin', label: 'Entrar' }, { value: 'signup', label: 'Crear cuenta' }]" />

        <form class="flex flex-col gap-4" novalidate @submit.prevent="submit">
          <div v-if="mode === 'signup'" class="grid gap-4 sm:grid-cols-2">
            <AppField v-model="firstName" label="Nombre" autocomplete="given-name" :error="errors.firstName" />
            <AppField v-model="lastName" label="Apellidos" autocomplete="family-name" />
          </div>

          <AppField v-model="email" label="Correo electrónico" type="email" :icon="Mail" autocomplete="email" inputmode="email" :error="errors.email" />

          <AppField
            v-model="password"
            label="Contraseña"
            :type="showPassword ? 'text' : 'password'"
            :icon="Lock"
            :autocomplete="mode === 'signin' ? 'current-password' : 'new-password'"
            :error="errors.password"
            :hint="mode === 'signup' ? 'Mínimo 8 caracteres.' : undefined"
          >
            <template #suffix>
              <button type="button" class="flex size-11 items-center justify-center rounded-lg text-muted hover:text-ink" :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'" @click="showPassword = !showPassword">
                <component :is="showPassword ? EyeOff : Eye" :size="16" aria-hidden="true" />
              </button>
            </template>
          </AppField>

          <div v-if="mode === 'signin'" class="flex flex-wrap items-center justify-between gap-2">
            <label class="flex min-h-11 items-center gap-2 text-sm text-muted">
              <input v-model="remember" type="checkbox" class="size-4 accent-(--accent)" />
              Mantener la sesión
            </label>
            <button type="button" class="min-h-11 text-sm font-medium text-accent hover:underline" @click="openForgot">¿Olvidaste la contraseña?</button>
          </div>

          <label v-else class="flex items-start gap-2 text-sm text-muted">
            <input v-model="acceptTerms" type="checkbox" class="mt-0.5 size-4 accent-(--accent)" />
            <span>Acepto los términos de uso y la política de privacidad.</span>
          </label>
          <p v-if="errors.terms" class="-mt-2 text-xs text-neg">{{ errors.terms }}</p>

          <p v-if="formError" role="alert" class="rounded-xl bg-neg-soft px-3.5 py-2.5 text-sm text-neg">{{ formError }}</p>

          <AppButton type="submit" block :loading="loading">{{ mode === 'signin' ? 'Entrar' : 'Crear cuenta' }}</AppButton>
        </form>

        <div class="flex items-center gap-3 text-xs text-muted">
          <span class="h-px flex-1 bg-line" /> o <span class="h-px flex-1 bg-line" />
        </div>

        <div class="flex flex-col gap-2.5">
          <AppButton variant="secondary" block :disabled="loading" @click="google">Continuar con Google</AppButton>
          <AppButton variant="ghost" block :disabled="loading" @click="guest">Probar como invitado</AppButton>
          <p class="text-center text-xs text-muted">Como invitado tus datos se quedan solo en este navegador y no se sincronizan.</p>
        </div>
      </div>
    </main>

    <AppModal v-model="forgotOpen" title="Recuperar contraseña">
      <p v-if="forgotSent" class="rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent">
        Si existe una cuenta con ese correo, recibirás un enlace para crear una contraseña nueva.
      </p>
      <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="sendReset">
        <p class="text-sm text-muted">Te enviaremos un enlace para elegir una contraseña nueva.</p>
        <AppField v-model="forgotEmail" label="Correo electrónico" type="email" :icon="Mail" autocomplete="email" inputmode="email" :error="forgotError" />
        <AppButton type="submit" block :loading="forgotLoading">Enviar enlace</AppButton>
      </form>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Check, Eye, EyeOff, Lock, Mail } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppField from '../components/ui/AppField.vue';
import AppModal from '../components/ui/AppModal.vue';
import BrandLogo from '../components/ui/BrandLogo.vue';
import Segmented from '../components/ui/Segmented.vue';
import { authService } from '../services/auth';
import { useUserStore } from '../store/user';
import { errorMessage } from '../lib/errors';

const router = useRouter();
const userStore = useUserStore();

const mode = ref<'signin' | 'signup'>('signin');
const firstName = ref('');
const lastName = ref('');
const email = ref('');
const password = ref('');
const showPassword = ref(false);
const remember = ref(true);
const acceptTerms = ref(false);
const loading = ref(false);
const formError = ref('');
const errors = reactive({ firstName: '', email: '', password: '', terms: '' });

const forgotOpen = ref(false);
const forgotEmail = ref('');
const forgotError = ref('');
const forgotSent = ref(false);
const forgotLoading = ref(false);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(): boolean {
  errors.firstName = mode.value === 'signup' && !firstName.value.trim() ? 'Indica tu nombre.' : '';
  errors.email = EMAIL_PATTERN.test(email.value.trim()) ? '' : 'Escribe un correo válido.';
  errors.password = !password.value
    ? 'Escribe la contraseña.'
    : mode.value === 'signup' && password.value.length < 8
      ? 'Debe tener al menos 8 caracteres.'
      : '';
  errors.terms = mode.value === 'signup' && !acceptTerms.value ? 'Tienes que aceptar para crear la cuenta.' : '';
  return !Object.values(errors).some(Boolean);
}

async function submit() {
  formError.value = '';
  if (!validate()) return;

  loading.value = true;
  const result = mode.value === 'signin'
    ? await userStore.signIn(email.value.trim(), password.value, remember.value)
    : await userStore.signUp({ email: email.value.trim(), password: password.value, first_name: firstName.value.trim(), last_name: lastName.value.trim() });
  loading.value = false;

  if (result.success) router.push('/dashboard');
  else formError.value = result.error;
}

async function google() {
  formError.value = '';
  loading.value = true;
  const result = await userStore.signInWithGoogle();
  loading.value = false;

  if (result.success) router.push('/dashboard');
  else formError.value = result.error;
}

async function guest() {
  await userStore.setGuestMode(true);
  router.push('/dashboard');
}

function openForgot() {
  forgotEmail.value = email.value;
  forgotError.value = '';
  forgotSent.value = false;
  forgotOpen.value = true;
}

async function sendReset() {
  if (!EMAIL_PATTERN.test(forgotEmail.value.trim())) {
    forgotError.value = 'Escribe un correo válido.';
    return;
  }
  forgotError.value = '';
  forgotLoading.value = true;
  try {
    await authService.sendPasswordReset(forgotEmail.value.trim());
    forgotSent.value = true;
  } catch (error) {
    forgotError.value = errorMessage(error) || 'No se pudo enviar el enlace.';
  } finally {
    forgotLoading.value = false;
  }
}
</script>
