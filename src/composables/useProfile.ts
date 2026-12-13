import { computed, ref } from 'vue';
import { profileService } from '../services/profile';
import { useUserStore } from '../store/user';
import type { ProfileData } from '../types/Profile';

const GUEST_KEY = 'guest_profile';
const profile = ref<ProfileData | null>(null);
// Hasta que se sabe si hay perfil guardado no se puede decidir si toca la bienvenida.
const loaded = ref(false);

function readGuest(): ProfileData | null {
  try {
    return JSON.parse(localStorage.getItem(GUEST_KEY) ?? 'null') as ProfileData | null;
  } catch {
    return null;
  }
}

export function useProfile() {
  const userStore = useUserStore();

  async function load() {
    profile.value = null;
    loaded.value = false;
    if (userStore.isGuestMode) {
      profile.value = readGuest();
      loaded.value = true;
      return;
    }
    if (!userStore.user) return;
    try {
      profile.value = await profileService.get(userStore.user.id);
      loaded.value = true;
    } catch {
      // Sin perfil se muestra el nombre derivado del correo.
    }
  }

  async function save(data: Partial<ProfileData>) {
    if (userStore.isGuestMode) {
      profile.value = { ...profile.value, ...data };
      localStorage.setItem(GUEST_KEY, JSON.stringify(profile.value));
      return;
    }
    if (!userStore.user) return;
    await profileService.save(userStore.user.id, data);
    profile.value = { ...profile.value, ...data };
  }

  const displayName = computed(() => {
    const alias = profile.value?.alias?.trim();
    if (alias) return alias;
    if (userStore.isGuestMode) return 'Invitado';
    const full = [profile.value?.first_name, profile.value?.last_name].filter(Boolean).join(' ');
    return full || userStore.user?.email?.split('@')[0] || 'Usuario';
  });

  const avatarColor = computed(() => profile.value?.avatar_color ?? 0);
  const avatarPhoto = computed(() => profile.value?.avatar_photo ?? null);
  const avatarId = computed(() => profile.value?.avatar_id ?? null);

  return { profile, loaded, displayName, avatarColor, avatarPhoto, avatarId, load, save };
}
