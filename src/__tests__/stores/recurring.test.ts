import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createInMemoryRepositories } from '@/shared/testing/inMemoryRepositories';
import { useRecurringStore } from '../../store/recurring';
import { useTransactionStore } from '../../store/transactions';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock('@/shared/data', () => ({ getRepositories: () => mocks.repos }));

describe('store de recurrentes', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 20, 12));
    mocks.repos = createInMemoryRepositories();
  });

  it('genera los movimientos vencidos y adelanta la fecha', async () => {
    const recurring = useRecurringStore();
    const transactions = useTransactionStore();
    await recurring.add({ type: 'expense', description: 'Alquiler', categoryId: 'c1', amountCents: 80000, frequency: 'monthly', nextDate: '2026-10-05', active: true });

    const created = await recurring.applyDue();

    expect(created).toBe(3);
    expect(transactions.transactions.map(t => t.date).sort()).toEqual(['2026-10-05', '2026-11-05', '2026-12-05']);
    expect(recurring.rules[0].nextDate).toBe('2027-01-05');
  });

  it('no repite movimientos al ejecutarse otra vez', async () => {
    const recurring = useRecurringStore();
    await recurring.add({ type: 'expense', description: 'Gimnasio', categoryId: 'c1', amountCents: 3000, frequency: 'monthly', nextDate: '2026-12-01', active: true });

    await recurring.applyDue();
    const second = await recurring.applyDue();

    expect(second).toBe(0);
  });

  it('ignora las reglas pausadas', async () => {
    const recurring = useRecurringStore();
    await recurring.add({ type: 'expense', description: 'Pausada', categoryId: 'c1', amountCents: 100, frequency: 'weekly', nextDate: '2026-12-01', active: false });

    expect(await recurring.applyDue()).toBe(0);
  });
});
