import { computed, ref } from 'vue';
import { profileService } from '../services/profile';
import { useUserStore } from '../store/user';
import type { ProfileData } from '../types/Profile';

const profile = ref<ProfileData | null>(null);

export function useProfile() {
  const userStore = useUserStore();

  async function load() {
    profile.value = null;
    if (userStore.isGuestMode || !userStore.user) return;
    try {
      profile.value = await profileService.get(userStore.user.id);
    } catch {
      // Sin perfil se muestra el nombre derivado del correo.
    }
  }

  async function save(data: Partial<ProfileData>) {
    if (!userStore.user) return;
    await profileService.save(userStore.user.id, data);
    profile.value = { ...profile.value, ...data };
  }

  const displayName = computed(() => {
    if (userStore.isGuestMode) return 'Invitado';
    const full = [profile.value?.first_name, profile.value?.last_name].filter(Boolean).join(' ');
    return full || userStore.user?.email?.split('@')[0] || 'Usuario';
  });

  return { profile, displayName, load, save };
}
