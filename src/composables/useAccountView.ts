import { computed, ref } from 'vue';
import { useAccountStore } from '../store/accounts';
import { accountIdOf } from '@/shared/lib/accounts';
import type { Transaction } from '@/shared/types/Transaction';

// La cuenta que se está mirando se comparte entre Resumen y Estadísticas.
const view = ref('all');

export function useAccountView() {
  const accounts = useAccountStore();
  const account = computed(() => (view.value === 'all' ? undefined : accounts.active.find(a => a.id === view.value)));
  const options = computed(() => [{ value: 'all', label: 'Todas las cuentas' }, ...accounts.active.map(a => ({ value: a.id, label: a.name }))]);
  // Las compras con tarjeta no tocan ninguna cuenta hasta que se cobra el cargo.
  const filter = (list: Transaction[]) => {
    const current = account.value;
    return current ? list.filter(t => !t.cardId && accountIdOf(t, accounts.accounts) === current.id) : list;
  };
  return { view, account, options, filter };
}
