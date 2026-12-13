import { useCategoryStore } from '../store/categories';
import { useTransactionStore } from '../store/transactions';
import type { SharedExpense } from '../types/Space';
import type { Transfer } from '../lib/split';

const SPACES_CATEGORY = 'Espacios compartidos';

// Une lo que pagas en un espacio con tu cuenta personal.
export function useSharedRecord() {
  const transactions = useTransactionStore();
  const categories = useCategoryStore();

  const linkedTo = (expenseId: string) => transactions.transactions.find(t => t.spaceExpenseId === expenseId);

  // Lo que pagaste tú sale entero de tu cuenta, aunque luego te devuelvan una parte.
  async function record(spaceId: string, expense: SharedExpense, categoryId: string) {
    return transactions.add({ type: 'expense', description: expense.description, categoryId, amountCents: expense.amountCents, date: expense.date, spaceId, spaceExpenseId: expense.id });
  }

  async function sync(spaceId: string, expense: SharedExpense, mine: boolean, categoryId: string) {
    const linked = linkedTo(expense.id);
    if (!mine) return linked ? transactions.remove(linked.id) : true;
    if (!linked) return !!(await record(spaceId, expense, categoryId));
    return transactions.update({ ...linked, description: expense.description, amountCents: expense.amountCents, date: expense.date, categoryId });
  }

  async function unlink(expenseId: string) {
    const linked = linkedTo(expenseId);
    return linked ? transactions.remove(linked.id) : true;
  }

  // Refleja en tu cuenta solo tu parte de una liquidación: lo que te devuelven entra y lo que pagas sale.
  async function settle(spaceId: string, spaceName: string, transfers: Transfer[], me: string, nameOf: (id: string) => string, date: string) {
    for (const t of transfers.filter(item => item.from === me || item.to === me)) {
      const incoming = t.to === me;
      const category = await categories.ensure(SPACES_CATEGORY, incoming ? 'income' : 'expense', 5);
      if (!category) continue;
      await transactions.add({
        type: incoming ? 'income' : 'expense',
        description: incoming ? `Reembolso de ${nameOf(t.from)} · ${spaceName}` : `Pago a ${nameOf(t.to)} · ${spaceName}`,
        categoryId: category.id,
        amountCents: t.cents,
        date,
        spaceId
      });
    }
  }

  return { linkedTo, record, sync, unlink, settle };
}
