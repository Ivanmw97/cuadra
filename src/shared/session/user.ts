import { defineStore } from 'pinia';
import type { AppUser } from '../types/AppUser';

// Solo el estado de la sesión. Las acciones (entrar, salir, reiniciar datos) están en useAuth.
export const useUserStore = defineStore('user', {
  state: () => ({
    user: null as AppUser | null,
    isLoading: false,
    isGuestMode: false
  }),

  actions: {
    setUser(user: AppUser | null) {
      this.user = user;
    },

    // Salir del modo invitado no toca datos: lo puede pedir cualquier función sin depender de `auth`.
    leaveGuestMode() {
      this.isGuestMode = false;
      localStorage.setItem('guestMode', 'false');
    }
  }
});
