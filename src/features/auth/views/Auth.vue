<template>
  <div class="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
    <AuthShowcase :points="points" />

    <main class="flex flex-col pb-4 lg:items-center lg:justify-center lg:px-4 lg:py-4">
      <header class="relative flex h-24 shrink-0 items-start gap-2.5 overflow-hidden rounded-b-3xl bg-brand-deep px-5 pt-5 text-white lg:hidden">
        <div class="mobile-hero" aria-hidden="true" />
        <BrandLogo :size="30" inverted class="relative" />
        <div class="relative flex flex-col leading-tight">
          <span class="font-display text-xl font-bold">Cuadra</span>
          <span class="text-xs text-brand-mist/85">Cuentas claras, solos o en equipo.</span>
        </div>
      </header>

      <div class="relative z-10 mx-4 -mt-6 flex flex-col gap-4 rounded-2xl border border-brand-deep/10 bg-surface p-5 shadow-[0_12px_32px_-8px_rgb(11_61_46/0.14)] lg:mx-0 lg:mt-0 lg:w-full lg:max-w-105 lg:p-6">

        <Segmented v-model="mode" block label="Entrar o registrarse" :options="[{ value: 'signin', label: 'Entrar' }, { value: 'signup', label: 'Crear cuenta' }]" />

        <div class="flex flex-col gap-1">
          <h2 class="font-display text-2xl font-bold">{{ mode === 'signin' ? 'Bienvenido de nuevo' : 'Crea tu cuenta' }}</h2>
          <p class="text-sm text-muted">{{ mode === 'signin' ? 'Entra para ver tus cuentas.' : 'Te lleva menos de un minuto.' }}</p>
        </div>

        <form class="flex flex-col gap-3.5" novalidate @submit.prevent="submit">
          <div v-if="mode === 'signup'" class="grid grid-cols-2 gap-3">
            <AppField v-model="firstName" label="Nombre" autocomplete="given-name" :error="errors.firstName" />
            <AppField v-model="lastName" label="Apellidos" autocomplete="family-name" />
          </div>

          <AppField v-model="email" label="Correo" type="email" placeholder="tu@correo.com" :icon="Mail" autocomplete="email" inputmode="email" :error="errors.email" />

          <AppField
            v-model="password"
            label="Contraseña"
            placeholder="••••••••"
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
              Recordarme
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
          <div class="grid grid-cols-2 gap-2.5">
            <AppButton variant="secondary" block :disabled="loading" @click="google"><GoogleIcon />Google</AppButton>
            <AppButton variant="secondary" block :disabled="loading" :icon="Mail" @click="openLink">Por correo</AppButton>
          </div>
          <AppButton variant="ghost" block :disabled="loading" @click="guest">Probar como invitado</AppButton>
          <p class="text-center text-xs text-muted">Como invitado tus datos se quedan solo en este navegador.</p>
        </div>
      </div>
    </main>

    <AppModal v-model="linkOpen" :title="linkConfirm ? 'Confirma tu correo' : 'Entrar con enlace'">
      <p v-if="linkSent" class="rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent">
        Te hemos enviado un enlace a {{ linkEmail }}. Ábrelo en este mismo navegador para entrar.
      </p>
      <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="submitLink">
        <p class="text-sm text-muted">
          {{ linkConfirm ? 'Escribe el correo al que llegó el enlace para terminar de entrar.' : 'Sin contraseña: te enviamos un enlace de un solo uso. Si no tienes cuenta, se crea al entrar.' }}
        </p>
        <AppField v-model="linkEmail" label="Correo electrónico" type="email" :icon="Mail" autocomplete="email" inputmode="email" :error="linkError" />
        <AppButton type="submit" block :loading="linkLoading">{{ linkConfirm ? 'Entrar' : 'Enviar enlace' }}</AppButton>
      </form>
    </AppModal>

    <AppModal v-model="guestPromptOpen" title="Antes de entrar con tu cuenta">
      <p class="text-sm text-muted">Los datos de invitado no pasan solos a la cuenta: al entrar se borran de este navegador. Puedes llevártelos ahora.</p>
      <ul class="flex flex-col gap-1.5 text-sm">
        <li>· Descargar una copia (JSON) y, ya dentro de tu cuenta, restaurarla en Ajustes › Datos.</li>
        <li>· O continuar sin copia: empezarás la cuenta desde cero.</li>
      </ul>
      <div class="modal-actions">
        <AppButton variant="ghost" @click="answerGuestPrompt(false)">Cancelar</AppButton>
        <AppButton variant="secondary" @click="answerGuestPrompt(true)">Continuar sin copia</AppButton>
        <AppButton @click="downloadGuestCopy">Descargar copia y continuar</AppButton>
      </div>
    </AppModal>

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
import { onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Eye, EyeOff, Lock, Mail } from '@lucide/vue';
import AppButton from '@/shared/ui/AppButton.vue';
import AppField from '@/shared/ui/AppField.vue';
import AppModal from '@/shared/ui/AppModal.vue';
import GoogleIcon from '../components/GoogleIcon.vue';
import AuthShowcase from '../components/AuthShowcase.vue';
import BrandLogo from '@/shared/ui/BrandLogo.vue';
import Segmented from '@/shared/ui/Segmented.vue';
import { authService } from '../services/auth';
import { useAuth } from '../composables/useAuth';
import { errorMessage } from '@/shared/lib/errors';
import { today } from '@/shared/lib/dates';
import { download } from '@/features/transactions';
import { guestBackupText, hasGuestData } from '../lib/guestData';

const router = useRouter();
const auth = useAuth();

const points = [
  'Apunta gastos en segundos, sin cuenta si quieres',
  'Presupuestos que te avisan antes de pasarte',
  'Espacios compartidos con saldos claros para el piso o el viaje'
];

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

// Entrar con una cuenta borra los datos de invitado: antes se avisa y se ofrece una copia.
const guestPromptOpen = ref(false);
let resolveGuestPrompt: ((proceed: boolean) => void) | null = null;

function confirmGuestData(): Promise<boolean> {
  if (!hasGuestData()) return Promise.resolve(true);
  guestPromptOpen.value = true;
  return new Promise(resolve => {
    resolveGuestPrompt = resolve;
  });
}

function answerGuestPrompt(proceed: boolean) {
  const resolve = resolveGuestPrompt;
  resolveGuestPrompt = null;
  guestPromptOpen.value = false;
  resolve?.(proceed);
}

async function downloadGuestCopy() {
  download(`cuadra-invitado-${today()}.json`, await guestBackupText(), 'application/json');
  answerGuestPrompt(true);
}

// Cerrar el aviso con la X o Escape es cancelar.
watch(guestPromptOpen, open => {
  if (!open && resolveGuestPrompt) answerGuestPrompt(false);
});

const forgotOpen = ref(false);
const forgotEmail = ref('');
const forgotError = ref('');
const forgotSent = ref(false);
const forgotLoading = ref(false);

const linkOpen = ref(false);
const linkEmail = ref('');
const linkError = ref('');
const linkSent = ref(false);
const linkLoading = ref(false);
// Verdadero al volver desde el enlace sin el correo guardado (otro navegador u otro dispositivo).
const linkConfirm = ref(false);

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
  if (!(await confirmGuestData())) return;

  loading.value = true;
  const result = mode.value === 'signin'
    ? await auth.signIn(email.value.trim(), password.value, remember.value)
    : await auth.signUp({ email: email.value.trim(), password: password.value, first_name: firstName.value.trim(), last_name: lastName.value.trim() });
  loading.value = false;

  if (result.success) router.push('/dashboard');
  else formError.value = result.error;
}

async function google() {
  formError.value = '';
  if (!(await confirmGuestData())) return;
  loading.value = true;
  const result = await auth.signInWithGoogle();
  loading.value = false;

  if (result.success) router.push('/dashboard');
  else formError.value = result.error;
}

function openLink() {
  linkEmail.value = email.value;
  linkError.value = '';
  linkSent.value = false;
  linkConfirm.value = false;
  linkOpen.value = true;
}

async function submitLink() {
  const address = linkEmail.value.trim();
  if (!EMAIL_PATTERN.test(address)) {
    linkError.value = 'Escribe un correo válido.';
    return;
  }
  linkError.value = '';
  linkLoading.value = true;
  try {
    if (linkConfirm.value) {
      if (!(await confirmGuestData())) return;
      const result = await auth.signInWithEmailLink(address, window.location.href);
      if (result.success) router.push('/dashboard');
      else linkError.value = result.error;
    } else {
      await authService.sendEmailLink(address);
      linkSent.value = true;
    }
  } catch (error) {
    linkError.value = errorMessage(error) || 'No se pudo enviar el enlace.';
  } finally {
    linkLoading.value = false;
  }
}

onMounted(async () => {
  if (!authService.isEmailLink(window.location.href)) return;
  const saved = authService.savedEmailLinkAddress();
  if (!saved) {
    linkEmail.value = '';
    linkConfirm.value = true;
    linkOpen.value = true;
    return;
  }
  if (!(await confirmGuestData())) return;
  loading.value = true;
  const result = await auth.signInWithEmailLink(saved, window.location.href);
  loading.value = false;
  if (result.success) router.push('/dashboard');
  else formError.value = result.error;
});

async function guest() {
  await auth.setGuestMode(true);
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

<style scoped>
.mobile-hero {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 10% 0%, #0f6b4f 0%, transparent 60%),
    linear-gradient(to right, rgb(139 224 188 / 0.08) 1px, transparent 1px),
    linear-gradient(to bottom, rgb(139 224 188 / 0.08) 1px, transparent 1px);
  background-size: auto, 28px 28px, 28px 28px;
}
</style>
