import { computed } from 'vue';
import { useDebtStore } from '../store/debts';

export const ACCOUNT = 'account';

// Opciones de "Pagar con": la cuenta o cada tarjeta de crédito registrada.
export function usePayWith() {
  const debts = useDebtStore();
  const cards = computed(() => debts.debts.filter(d => d.kind === 'card'));
  const options = computed(() => [{ value: ACCOUNT, label: 'Mi cuenta' }, ...cards.value.map(c => ({ value: c.id, label: c.name }))]);
  const cardIdOf = (choice: string) => (choice === ACCOUNT ? {} : { cardId: choice });
  return { cards, options, cardIdOf };
}
