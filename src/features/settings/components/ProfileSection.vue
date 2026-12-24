<template>
  <AppCard v-if="userStore.isGuestMode" class="flex flex-col gap-3 border-accent/30! bg-accent-soft!">
    <h2 class="font-display text-lg font-semibold">Estás usando Cuadra como invitado</h2>
    <p class="text-sm">Tus datos solo existen en este navegador: si lo limpias o cambias de dispositivo, se pierden. Con una cuenta se guardan en la nube y los tienes en todos tus dispositivos.</p>
    <div><AppButton @click="createAccount">Crear una cuenta</AppButton></div>
  </AppCard>

  <AppCard class="flex flex-col gap-5">
    <h2 class="font-display text-lg font-semibold">Tu imagen</h2>
    <div class="flex flex-wrap items-center gap-5">
      <Avatar :name="displayName" :size="88" :color-index="color" :photo="photo" :avatar-id="avatarId" />
      <div class="flex flex-col gap-2.5">
        <div class="flex flex-wrap gap-2.5">
          <AppButton variant="secondary" :icon="ImagePlus" :loading="uploading" @click="fileInput?.click()">Subir foto</AppButton>
          <AppButton v-if="photo" variant="ghost" :icon="Trash2" @click="removePhoto">Quitar foto</AppButton>
        </div>
        <input ref="fileInput" type="file" accept="image/*" class="hidden" @change="onPhoto" />
        <p class="text-xs text-muted">Se recorta en cuadrado y se guarda reducida.</p>
      </div>
    </div>
    <fieldset class="flex flex-col gap-2">
      <legend class="text-[13px] font-medium text-ink">O elige un avatar</legend>
      <div class="grid grid-cols-4 gap-x-3 gap-y-5 p-2 sm:grid-cols-7">
        <button
          type="button"
          :aria-pressed="!photo && !avatarId"
          aria-label="Mis iniciales"
          :class="['mx-auto flex size-14 items-center justify-center rounded-full ring-2 ring-offset-2 ring-offset-surface transition', !photo && !avatarId ? 'ring-ink' : 'ring-transparent hover:ring-line']"
          @click="chooseInitials"
        >
          <Avatar :name="displayName" :size="52" :color-index="color" />
        </button>
        <button
          v-for="item in AVATARS"
          :key="item.id"
          type="button"
          :aria-pressed="!photo && avatarId === item.id"
          :aria-label="item.name"
          :title="item.name"
          :class="['mx-auto flex size-14 items-center justify-center rounded-full ring-2 ring-offset-2 ring-offset-surface transition', !photo && avatarId === item.id ? 'ring-ink' : 'ring-transparent hover:ring-line']"
          @click="chooseAvatar(item.id)"
        >
          <Avatar :name="item.name" :size="52" :avatar-id="item.id" />
        </button>
      </div>
    </fieldset>
    <fieldset v-if="!photo && !avatarId" class="flex flex-col gap-2">
      <legend class="text-[13px] font-medium text-ink">Color de tus iniciales</legend>
      <div class="flex flex-wrap gap-1.5 p-1">
        <button
          v-for="index in 8"
          :key="index"
          type="button"
          :aria-pressed="color === index - 1"
          :aria-label="`Color ${index}`"
          class="group flex size-11 items-center justify-center rounded-full"
          @click="setColor(index - 1)"
        >
          <span
            :class="['size-9 rounded-full ring-2 ring-offset-2 ring-offset-surface transition', color === index - 1 ? 'ring-ink' : 'ring-transparent group-hover:ring-line']"
            :style="{ background: `var(--cat-${index - 1})` }"
          />
        </button>
      </div>
    </fieldset>
  </AppCard>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Datos personales</h2>
    <form class="grid gap-4 sm:grid-cols-2" novalidate @submit.prevent="saveProfile">
      <AppField v-model="alias" label="Cómo te llamamos" placeholder="Tu nombre corto" hint="Es el que sale en el saludo y en el menú." class="sm:col-span-2" />
      <template v-if="!userStore.isGuestMode">
        <AppField v-model="firstName" label="Nombre" autocomplete="given-name" />
        <AppField v-model="lastName" label="Apellidos" autocomplete="family-name" />
        <AppField :model-value="userStore.user?.email ?? ''" label="Correo electrónico" disabled hint="El correo no se puede cambiar." class="sm:col-span-2" />
      </template>
      <div class="sm:col-span-2"><AppButton type="submit" :loading="saving">Guardar</AppButton></div>
    </form>
  </AppCard>

  <AppCard class="flex flex-col gap-4">
    <h2 class="font-display text-lg font-semibold">Tu cuenta en cifras</h2>
    <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="item in facts" :key="item.label" class="flex flex-col gap-0.5 rounded-xl border border-line px-4 py-3">
        <dt class="text-xs text-muted">{{ item.label }}</dt>
        <dd class="font-display text-lg font-semibold tabular-nums">{{ item.value }}</dd>
      </div>
    </dl>
  </AppCard>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ImagePlus, Trash2 } from '@lucide/vue';
import AppButton from '@/shared/ui/AppButton.vue';
import AppCard from '@/shared/ui/AppCard.vue';
import AppField from '@/shared/ui/AppField.vue';
import Avatar from '@/shared/ui/Avatar.vue';
import { useProfile } from '@/shared/composables/useProfile';
import { useToast } from '@/shared/composables/useToast';
import { useDebtStore } from '@/features/debts';
import { useGoalStore } from '@/features/goals';
import { useSpaceStore } from '@/features/spaces';
import { useTransactionStore } from '@/features/transactions';
import { useUserStore } from '@/shared/session/user';
import { useAuth } from '@/features/auth';
import { photoToDataUrl } from '../lib/avatar';
import { AVATARS } from '@/shared/lib/avatars';
import { errorMessage } from '@/shared/lib/errors';

const router = useRouter();
const userStore = useUserStore();
const auth = useAuth();
const toast = useToast();
const { profile, displayName, avatarColor, avatarPhoto, avatarId, load, save } = useProfile();
const transactions = useTransactionStore();
const goals = useGoalStore();
const debts = useDebtStore();
const spaces = useSpaceStore();

const alias = ref('');
const firstName = ref('');
const lastName = ref('');
const saving = ref(false);
const uploading = ref(false);
const fileInput = ref<HTMLInputElement>();

const color = computed(() => avatarColor.value);
const photo = computed(() => avatarPhoto.value);

function fill() {
  alias.value = profile.value?.alias ?? '';
  firstName.value = profile.value?.first_name ?? '';
  lastName.value = profile.value?.last_name ?? '';
}

load().then(fill);
watch(profile, fill);

async function persist(data: Parameters<typeof save>[0], message: string) {
  try {
    await save(data);
    toast.success(message);
  } catch (error) {
    toast.error(errorMessage(error) || 'No se pudo guardar');
  }
}

async function saveProfile() {
  saving.value = true;
  const data = userStore.isGuestMode
    ? { alias: alias.value.trim() || null }
    : { alias: alias.value.trim() || null, first_name: firstName.value.trim() || null, last_name: lastName.value.trim() || null };
  await persist(data, 'Perfil guardado');
  saving.value = false;
}

const setColor = (index: number) => persist({ avatar_color: index }, 'Color cambiado');
const removePhoto = () => persist({ avatar_photo: null }, 'Foto quitada');
const chooseAvatar = (id: string) => persist({ avatar_id: id, avatar_photo: null }, 'Avatar cambiado');
const chooseInitials = () => persist({ avatar_id: null, avatar_photo: null }, 'Ahora se ven tus iniciales');

async function onPhoto(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  uploading.value = true;
  try {
    await persist({ avatar_photo: await photoToDataUrl(file), avatar_id: null }, 'Foto actualizada');
  } catch (error) {
    toast.error(errorMessage(error) || 'No se pudo usar esa imagen');
  } finally {
    uploading.value = false;
  }
}

async function createAccount() {
  await auth.setGuestMode(false);
  router.push('/auth');
}

const since = computed(() => {
  const raw = userStore.user?.createdAt;
  return raw ? new Date(raw).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) : '—';
});
const method = computed(() => {
  if (userStore.isGuestMode) return 'Invitado';
  const providers = userStore.user?.providers ?? [];
  return providers.includes('google.com') ? 'Google' : providers.includes('password') ? 'Correo y contraseña' : 'Cuenta';
});

const facts = computed(() => [
  { label: 'Tipo de cuenta', value: method.value },
  ...(userStore.isGuestMode ? [] : [{ label: 'Miembro desde', value: since.value }]),
  { label: 'Movimientos', value: String(transactions.transactions.length) },
  { label: 'Metas de ahorro', value: String(goals.goals.length) },
  { label: 'Deudas y tarjetas', value: String(debts.debts.length) },
  ...(userStore.isGuestMode ? [] : [{ label: 'Espacios', value: String(spaces.spaces.length) }])
]);
</script>
