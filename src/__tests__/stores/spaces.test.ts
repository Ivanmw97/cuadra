import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useSpaceStore } from '../../store/spaces';
import { useUserStore } from '@/shared/session/user';
import type { SharedExpense, Space } from '../../types/Space';

const fake = vi.hoisted(() => ({
  expenseListener: null as null | ((items: SharedExpense[]) => void),
  server: [] as SharedExpense[]
}));

vi.mock('../../services/spaces', () => ({
  spacesService: {
    watchMine: (_id: string, onData: (spaces: Space[], pending: Set<string>) => void) => {
      onData([{ id: 's1', name: 'Piso', ownerId: 'u1', memberIds: ['u1'], members: {}, invitedEmails: [] }], new Set());
      return () => undefined;
    },
    watchInvites: () => () => undefined,
    watchExpenses: (_id: string, onData: (items: SharedExpense[]) => void) => {
      fake.expenseListener = onData;
      return () => undefined;
    },
    // Firestore entrega el documento al listener local antes de resolver la escritura.
    addExpense: async (_id: string, expense: Omit<SharedExpense, 'id'>) => {
      const created = { ...expense, id: 'e1' };
      fake.server = [created];
      fake.expenseListener?.([...fake.server]);
      return created;
    }
  }
}));

const expense: Omit<SharedExpense, 'id'> = { description: 'Compra', amountCents: 3000, paidBy: 'u1', date: '2026-12-23', split: { u1: 1500, u2: 1500 }, status: 'pending' };

describe('store de espacios', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    fake.expenseListener = null;
    fake.server = [];
    useUserStore().user = { id: 'u1', email: 'ana@test.local', createdAt: null, providers: [] };
  });

  it('un gasto añadido no se duplica cuando el listener ya lo entregó', async () => {
    const spaces = useSpaceStore();
    spaces.startSync();

    await spaces.addExpense('s1', expense);

    expect(spaces.expenses.s1).toHaveLength(1);
    spaces.stopSync();
  });

  it('el gasto sigue una sola vez si el listener lo entrega después', async () => {
    const spaces = useSpaceStore();
    spaces.startSync();
    const listener = fake.expenseListener;

    await spaces.addExpense('s1', expense);
    listener?.([...fake.server]);

    expect(spaces.expenses.s1).toHaveLength(1);
    spaces.stopSync();
  });
});
