import { computed, ref } from 'vue';
import { useAccountStore } from '../../../store/accounts';
import { useCategoryStore } from '@/features/categories';
import { useTransactionStore } from '../../../store/transactions';
import { useProfile } from '@/shared/composables/useProfile';

const dismissed = ref(false);

// La bienvenida es solo para quien empieza de cero: sin perfil completado y sin ningún movimiento.
export function useOnboarding() {
  const { profile, loaded } = useProfile();
  const accounts = useAccountStore();
  const transactions = useTransactionStore();
  const categories = useCategoryStore();

  const needed = computed(
    () =>
      loaded.value &&
      !profile.value?.onboarded &&
      !dismissed.value &&
      !accounts.isLoading &&
      !transactions.isLoading &&
      !categories.isLoading &&
      accounts.accounts.length > 0 &&
      categories.categories.length > 0 &&
      transactions.transactions.length === 0
  );

  return { needed, dismiss: () => (dismissed.value = true) };
}
