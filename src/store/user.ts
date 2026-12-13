import { defineStore, getActivePinia } from 'pinia';
import { authService } from '../services/auth';
import { profileService } from '../services/profile';
import { errorMessage } from '../lib/errors';
import type { AppUser } from '../types/AppUser';
import { useTransactionStore } from './transactions';
import { useBudgetStore } from './budgets';
import { useCategoryStore } from './categories';
import { useGoalStore } from './goals';
import { useDebtStore } from './debts';
import { useRecurringStore } from './recurring';
import { useSpaceStore } from './spaces';

interface UserSignUpData {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
}

type Result = { success: true } | { success: false; error: string };

const GUEST_COLLECTIONS = ['transactions', 'budgets', 'categories', 'recurring', 'goals', 'debts'];
const LOCAL_KEYS = ['guestMode', 'userProfile', ...GUEST_COLLECTIONS.map(name => `guest_${name}`)];

function resetDataStores() {
  const pinia = getActivePinia();
  if (!pinia) return;
  const ids = Object.keys(pinia.state.value);
  if (ids.includes('transactions')) useTransactionStore().$reset();
  if (ids.includes('budgets')) useBudgetStore().$reset();
  if (ids.includes('categories')) useCategoryStore().$reset();
  if (ids.includes('goals')) useGoalStore().$reset();
  if (ids.includes('debts')) useDebtStore().$reset();
  if (ids.includes('recurring')) useRecurringStore().$reset();
  if (ids.includes('spaces')) useSpaceStore().$reset();
}

let initialization: Promise<void> | null = null;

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

    // La sesión se restaura una sola vez; el router y App esperan a la misma promesa.
    initialize() {
      initialization ??= this.restoreSession();
      return initialization;
    },

    async restoreSession() {
      this.isLoading = true;
      try {
        if (localStorage.getItem('guestMode') === 'true') {
          this.isGuestMode = true;
          return;
        }
        this.user = await authService.currentUser();
        authService.onChange(user => {
          if (!this.isGuestMode) this.user = user;
        });
      } catch (error) {
        console.error('Error initializing session:', errorMessage(error));
      } finally {
        this.isLoading = false;
      }
    },

    async setGuestMode(value: boolean) {
      if (value) resetDataStores();
      this.isGuestMode = value;
      localStorage.setItem('guestMode', value.toString());
    },

    async signIn(email: string, password: string, rememberMe = true): Promise<Result> {
      this.isLoading = true;
      try {
        this.user = await authService.signInWithEmail(email, password, rememberMe);
        this.isGuestMode = false;
        localStorage.removeItem('guestMode');
        return { success: true };
      } catch (error) {
        return { success: false, error: errorMessage(error) || 'Failed to sign in' };
      } finally {
        this.isLoading = false;
      }
    },

    async signInWithGoogle(): Promise<Result> {
      this.isLoading = true;
      try {
        const { user, displayName } = await authService.signInWithGoogle();
        const [first = '', ...rest] = (displayName ?? '').split(' ');
        await profileService.ensure(user.id, {
          email: user.email,
          first_name: first || null,
          last_name: rest.join(' ') || null,
          currency: '€',
          theme: 'light'
        });
        this.user = user;
        this.isGuestMode = false;
        localStorage.removeItem('guestMode');
        return { success: true };
      } catch (error) {
        return { success: false, error: errorMessage(error) || 'Failed to sign in with Google' };
      } finally {
        this.isLoading = false;
      }
    },

    async signUp(userData: UserSignUpData): Promise<Result> {
      this.isLoading = true;
      try {
        const user = await authService.signUpWithEmail(userData.email, userData.password);
        await profileService.save(user.id, {
          email: user.email,
          first_name: userData.first_name,
          last_name: userData.last_name,
          currency: '€',
          theme: 'light'
        });
        this.user = user;
        this.isGuestMode = false;
        localStorage.removeItem('guestMode');
        return { success: true };
      } catch (error) {
        return { success: false, error: errorMessage(error) || 'Failed to sign up' };
      } finally {
        this.isLoading = false;
      }
    },

    async signOut(): Promise<Result> {
      this.isLoading = true;
      try {
        await authService.signOut();
        this.user = null;
        this.isGuestMode = false;
        LOCAL_KEYS.forEach(key => localStorage.removeItem(key));
        resetDataStores();
        return { success: true };
      } catch (error) {
        return { success: false, error: errorMessage(error) || 'Failed to sign out' };
      } finally {
        this.isLoading = false;
      }
    }
  }
});
