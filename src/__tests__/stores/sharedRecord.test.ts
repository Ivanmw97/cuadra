import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createInMemoryRepositories } from '../helpers/inMemoryRepositories';
import { useSharedRecord } from '../../composables/useSharedRecord';
import { useSpaceStore } from '../../store/spaces';
import { useTransactionStore } from '../../store/transactions';
import { totals } from '../../lib/summary';
import type { SharedExpense } from '../../types/Space';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock('../../repositories', () => ({ getRepositories: () => mocks.repos }));
vi.mock('../../lib/firebase', () => ({ db: {}, auth: {} }));
vi.mock('../../services/spaces', () => ({
  spacesService: { addExpense: async (_: string, e: object) => ({ ...e, id: 'new-expense' }), removeExpense: async () => undefined }
}));

const expense: SharedExpense = { id: 'e1', description: 'Alquiler', amountCents: 80000, paidBy: 'a', date: '2026-12-02', split: { a: 40000, b: 40000 }, status: 'pending' };

describe('gastos de espacios en la cuenta personal', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mocks.repos = createInMemoryRepositories();
  });

  it('lo que pagas sale entero de tu cuenta y se mantiene enlazado al editar y borrar', async () => {
    const shared = useSharedRecord();
    const transactions = useTransactionStore();
    await shared.sync('s1', expense, true, 'cat');
    expect(transactions.transactions).toHaveLength(1);
    expect(transactions.transactions[0]).toMatchObject({ amountCents: 80000, spaceId: 's1', spaceExpenseId: 'e1' });

    await shared.sync('s1', { ...expense, amountCents: 90000 }, true, 'cat');
    expect(transactions.transactions).toHaveLength(1);
    expect(transactions.transactions[0].amountCents).toBe(90000);

    await shared.unlink('e1');
    expect(transactions.transactions).toHaveLength(0);
  });

  it('al saldar solo refleja mi parte: me devuelven entra, lo que pago sale', async () => {
    const shared = useSharedRecord();
    const transactions = useTransactionStore();
    const name = (id: string) => (id === 'a' ? 'Ana' : 'Bea');
    await shared.settle('s1', 'Piso', [{ from: 'b', to: 'a', cents: 40000 }, { from: 'c', to: 'b', cents: 100 }], 'a', name, '2026-12-31');
    expect(transactions.transactions).toHaveLength(1);
    expect(transactions.transactions[0]).toMatchObject({ type: 'income', amountCents: 40000, spaceId: 's1' });
  });

  it('el reembolso sube el saldo pero no es un ingreso', async () => {
    const shared = useSharedRecord();
    const transactions = useTransactionStore();
    await shared.sync('s1', expense, true, 'cat');
    await shared.settle('s1', 'Piso', [{ from: 'b', to: 'a', cents: 40000 }], 'a', () => 'Bea', '2026-12-31');
    expect(totals(transactions.transactions)).toMatchObject({ income: 0, expense: 80000, balance: -40000 });
  });

  it('un gasto compartido se apunta en el espacio y en la cuenta, repartido a partes iguales', async () => {
    const shared = useSharedRecord();
    const transactions = useTransactionStore();
    const space = { id: 's1', name: 'Piso', ownerId: 'a', memberIds: ['a', 'b'], members: {}, invitedEmails: [] };
    const ok = await shared.addShared(space, 'a', { type: 'expense', description: 'Luz', categoryId: 'cat', amountCents: 5001, date: '2026-12-05' });
    expect(ok).toBe(true);
    expect(transactions.transactions[0]).toMatchObject({ amountCents: 5001, spaceId: 's1', spaceExpenseId: 'new-expense' });
    expect(useSpaceStore().expenses.s1[0].split).toEqual({ a: 2501, b: 2500 });
  });
});

