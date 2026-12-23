import { getActivePinia } from 'pinia';
import { authService } from '../services/auth';
import { profileService } from '@/shared/data/profile';
import { errorMessage } from '@/shared/lib/errors';
import { useUserStore } from '@/shared/session/user';
import { useTransactionStore } from '@/features/transactions';
import { useBudgetStore } from '@/features/budgets';
import { useCategoryStore } from '@/features/categories';
import { useGoalStore } from '@/features/goals';
import { useDebtStore } from '@/features/debts';
import { useRecurringStore } from '@/features/recurring';
import { useSpaceStore } from '@/features/spaces';
import { useCategoryRuleStore } from '@/features/categories';
import { useAccountStore } from '@/features/accounts';

interface UserSignUpData {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
}

type Result = { success: true } | { success: false; error: string };

const GUEST_COLLECTIONS = ['transactions', 'budgets', 'categories', 'recurring', 'goals', 'debts', 'accounts', 'categoryRules', 'profile'];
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
  if (ids.includes('accounts')) useAccountStore().$reset();
  if (ids.includes('categoryRules')) useCategoryRuleStore().$reset();
  if (ids.includes('spaces')) {
    useSpaceStore().stopSync();
    useSpaceStore().$reset();
  }
}

// Los datos de invitado nunca deben llegar a una cuenta: al cambiar de identidad se vacían la memoria y el almacenamiento local.
function discardGuestData() {
  GUEST_COLLECTIONS.forEach(name => localStorage.removeItem(`guest_${name}`));
  localStorage.removeItem('guestMode');
  resetDataStores();
}

let initialization: Promise<void> | null = null;

// Acciones de sesión. El estado (usuario, invitado) vive en el store de usuario; aquí se cambia y se reinician los datos.
export function useAuth() {
  const store = useUserStore();

  // La sesión se restaura una sola vez; el router y App esperan a la misma promesa.
  function initialize() {
    initialization ??= restoreSession();
    return initialization;
  }

  async function restoreSession() {
    store.isLoading = true;
    try {
      if (localStorage.getItem('guestMode') === 'true') {
        store.isGuestMode = true;
        return;
      }
      store.user = await authService.currentUser();
      authService.onChange(user => {
        if (!store.isGuestMode) store.user = user;
      });
    } catch (error) {
      console.error('Error initializing session:', errorMessage(error));
    } finally {
      store.isLoading = false;
    }
  }

  async function setGuestMode(value: boolean) {
    if (!value) {
      store.leaveGuestMode();
      return;
    }
    resetDataStores();
    store.user = null;
    store.isGuestMode = true;
    localStorage.setItem('guestMode', 'true');
  }

  async function signIn(email: string, password: string, rememberMe = true): Promise<Result> {
    store.isLoading = true;
    try {
      const user = await authService.signInWithEmail(email, password, rememberMe);
      discardGuestData();
      store.user = user;
      store.isGuestMode = false;
      return { success: true };
    } catch (error) {
      return { success: false, error: errorMessage(error) || 'Failed to sign in' };
    } finally {
      store.isLoading = false;
    }
  }

  async function signInWithEmailLink(email: string, url: string): Promise<Result> {
    store.isLoading = true;
    try {
      const user = await authService.signInWithEmailLink(email, url);
      discardGuestData();
      // Si es su primera vez no hay ficha: se crea sin tocar la que ya exista.
      await profileService.ensure(user.id, { email: user.email, first_name: null, last_name: null, currency: '€', theme: 'light' });
      store.user = user;
      store.isGuestMode = false;
      return { success: true };
    } catch (error) {
      return { success: false, error: errorMessage(error) || 'No se pudo entrar con el enlace' };
    } finally {
      store.isLoading = false;
    }
  }

  async function signInWithGoogle(): Promise<Result> {
    store.isLoading = true;
    try {
      const { user, displayName } = await authService.signInWithGoogle();
      discardGuestData();
      const [first = '', ...rest] = (displayName ?? '').split(' ');
      await profileService.ensure(user.id, {
        email: user.email,
        first_name: first || null,
        last_name: rest.join(' ') || null,
        currency: '€',
        theme: 'light'
      });
      store.user = user;
      store.isGuestMode = false;
      return { success: true };
    } catch (error) {
      return { success: false, error: errorMessage(error) || 'Failed to sign in with Google' };
    } finally {
      store.isLoading = false;
    }
  }

  async function signUp(userData: UserSignUpData): Promise<Result> {
    store.isLoading = true;
    try {
      const user = await authService.signUpWithEmail(userData.email, userData.password);
      discardGuestData();
      // Sin esto el correo queda sin verificar para siempre; si falla no debe impedir el alta.
      await authService.sendVerification().catch(() => undefined);
      await profileService.save(user.id, {
        email: user.email,
        first_name: userData.first_name,
        last_name: userData.last_name,
        currency: '€',
        theme: 'light'
      });
      store.user = user;
      store.isGuestMode = false;
      return { success: true };
    } catch (error) {
      return { success: false, error: errorMessage(error) || 'Failed to sign up' };
    } finally {
      store.isLoading = false;
    }
  }

  async function signOut(): Promise<Result> {
    store.isLoading = true;
    try {
      await authService.signOut();
      store.user = null;
      store.isGuestMode = false;
      LOCAL_KEYS.forEach(key => localStorage.removeItem(key));
      resetDataStores();
      return { success: true };
    } catch (error) {
      return { success: false, error: errorMessage(error) || 'Failed to sign out' };
    } finally {
      store.isLoading = false;
    }
  }

  return { initialize, setGuestMode, signIn, signInWithEmailLink, signInWithGoogle, signUp, signOut };
}
