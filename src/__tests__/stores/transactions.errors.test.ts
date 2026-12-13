import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createInMemoryRepositories } from '../helpers/inMemoryRepositories';
import { useTransactionStore } from '../../store/transactions';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));

vi.mock('../../repositories', () => ({
  getRepositories: () => mocks.repos
}));

describe('Transaction store errors', () => {
  let repos: ReturnType<typeof createInMemoryRepositories>;

  beforeEach(() => {
    setActivePinia(createPinia());
    repos = createInMemoryRepositories();
    mocks.repos = repos;
  });

  it('keeps state untouched and exposes the error when saving fails', async () => {
    const store = useTransactionStore();
    repos.transactions.failWith(Object.assign(new Error('boom'), { code: 'permission-denied' }));

    const created = await store.addTransaction({
      type: 'expense',
      description: 'Coffee',
      category: 'Food',
      amount: 2,
      date: '2026-12-01'
    });

    expect(created).toBeUndefined();
    expect(store.transactions).toHaveLength(0);
    expect(store.error).toBe('You do not have permission to do this');
  });

  it('loads transactions sorted by date, newest first', async () => {
    const store = useTransactionStore();
    await repos.transactions.add({ type: 'expense', description: 'a', category: 'x', amount: 1, date: '2026-01-05' });
    await repos.transactions.add({ type: 'expense', description: 'b', category: 'x', amount: 1, date: '2026-03-01' });

    await store.loadTransactions();

    expect(store.transactions.map(t => t.description)).toEqual(['b', 'a']);
  });

  it('does nothing without a session', async () => {
    mocks.repos = null;
    const store = useTransactionStore();

    await store.loadTransactions();

    expect(store.transactions).toEqual([]);
    expect(store.error).toBe('');
  });
});
