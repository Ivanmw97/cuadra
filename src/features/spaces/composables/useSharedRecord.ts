import { useCategoryStore } from '@/features/categories';
import { useSpaceStore } from '../store/spaces';
import { useTransactionStore } from '../../../store/transactions';
import { equalSplit, type Transfer } from '../lib/split';
import type { SharedExpense, Space } from '../types/Space';
import type { Transaction } from '@/shared/types/Transaction';

const SPACES_CATEGORY = 'Espacios compartidos';

// Con qué se pagó: una tarjeta o una de tus cuentas.
type PayTarget = { cardId?: string; accountId?: string };

// Une lo que pagas en un espacio con tu cuenta personal.
export function useSharedRecord() {
  const spaces = useSpaceStore();
  const transactions = useTransactionStore();
  const categories = useCategoryStore();

  const linkedTo = (expenseId: string) => transactions.transactions.find(t => t.spaceExpenseId === expenseId);

  // Lo que pagaste tú sale entero de tu cuenta, aunque luego te devuelvan una parte.
  async function record(spaceId: string, expense: SharedExpense, categoryId: string, pay: PayTarget = {}) {
    return transactions.add({ type: 'expense', description: expense.description, categoryId, amountCents: expense.amountCents, date: expense.date, spaceId, spaceExpenseId: expense.id, ...pay });
  }

  async function sync(spaceId: string, expense: SharedExpense, mine: boolean, categoryId: string, pay: PayTarget = {}) {
    const linked = linkedTo(expense.id);
    if (!mine) return linked ? transactions.remove(linked.id) : true;
    if (!linked) return !!(await record(spaceId, expense, categoryId, pay));
    const next: Transaction = { ...linked, description: expense.description, amountCents: expense.amountCents, date: expense.date, categoryId };
    // Con la tarjeta o la cuenta anterior no se arrastra nada: el repositorio sustituye el documento entero.
    delete next.cardId;
    delete next.accountId;
    return transactions.update({ ...next, ...pay });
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

  // El gasto se apunta en el espacio (a partes iguales, pagado por mí) y en mi cuenta, enlazados; si falla lo segundo se deshace lo primero.
  async function addShared(space: Space, me: string, data: Omit<Transaction, 'id'>) {
    const expense = await spaces.addExpense(space.id, { description: data.description, amountCents: data.amountCents, paidBy: me, date: data.date, split: equalSplit(data.amountCents, space.memberIds), status: 'pending' });
    if (!expense) return false;
    const created = await transactions.add({ ...data, spaceId: space.id, spaceExpenseId: expense.id });
    if (!created) await spaces.removeExpense(space.id, expense.id);
    return !!created;
  }

  // Un movimiento que ya existía pasa a un espacio: se apunta allí como pagado por mí y se enlaza con el mismo movimiento.
  async function linkExisting(space: Space, me: string, transaction: Transaction) {
    const expense = await spaces.addExpense(space.id, { description: transaction.description, amountCents: transaction.amountCents, paidBy: me, date: transaction.date, split: equalSplit(transaction.amountCents, space.memberIds), status: 'pending' });
    if (!expense) return false;
    const done = await transactions.update({ ...transaction, spaceId: space.id, spaceExpenseId: expense.id });
    if (!done) await spaces.removeExpense(space.id, expense.id);
    return done;
  }

  const incomeCategory = () => categories.ensure(SPACES_CATEGORY, 'income', 5);

  // Me han pagado y lo apunto yo: cuenta ya y entra en mi cuenta como reembolso.
  async function addIncomingPayment(space: Space, me: string, fromId: string, cents: number, date: string) {
    const from = space.members[fromId]?.name ?? 'Miembro';
    const category = await incomeCategory();
    if (!category) return false;
    const expense = await spaces.addExpense(space.id, { description: `Pago de ${from}`, amountCents: cents, paidBy: fromId, date, split: { [me]: cents }, status: 'pending', payment: { to: me, state: 'accepted' } });
    if (!expense) return false;
    const created = await transactions.add({ type: 'income', description: `Pago de ${from} · ${space.name}`, categoryId: category.id, amountCents: cents, date, spaceId: space.id, spaceExpenseId: expense.id });
    if (!created) await spaces.removeExpense(space.id, expense.id);
    return !!created;
  }

  // Pago yo: sale ya de mi cuenta, pero no cuenta en el espacio hasta que quien lo recibe lo acepte.
  async function addOutgoingPayment(space: Space, me: string, toId: string, cents: number, date: string) {
    const to = space.members[toId]?.name ?? 'Miembro';
    const category = await categories.ensure(SPACES_CATEGORY, 'expense', 5);
    if (!category) return false;
    const expense = await spaces.addExpense(space.id, { description: `Pago a ${to}`, amountCents: cents, paidBy: me, date, split: { [toId]: cents }, status: 'pending', payment: { to: toId, state: 'proposed' } });
    if (!expense) return false;
    const created = await transactions.add({ type: 'expense', description: `Pago a ${to} · ${space.name}`, categoryId: category.id, amountCents: cents, date, spaceId: space.id, spaceExpenseId: expense.id });
    if (!created) await spaces.removeExpense(space.id, expense.id);
    return !!created;
  }

  // Quien recibe acepta el pago que le han propuesto: pasa a contar y entra en su cuenta.
  async function acceptPayment(space: Space, expense: SharedExpense) {
    const category = await incomeCategory();
    if (!category || !expense.payment) return false;
    const from = space.members[expense.paidBy]?.name ?? 'Miembro';
    const ok = await spaces.updateExpense(space.id, { ...expense, payment: { ...expense.payment, state: 'accepted' } });
    if (!ok) return false;
    return !!(await transactions.add({ type: 'income', description: `Pago de ${from} · ${space.name}`, categoryId: category.id, amountCents: expense.amountCents, date: expense.date, spaceId: space.id, spaceExpenseId: expense.id }));
  }

  function rejectPayment(space: Space, expense: SharedExpense) {
    if (!expense.payment) return false;
    return spaces.updateExpense(space.id, { ...expense, payment: { ...expense.payment, state: 'rejected' } });
  }

  return { linkExisting, addIncomingPayment, addOutgoingPayment, acceptPayment, rejectPayment, addShared, linkedTo, record, sync, unlink, settle };
}
