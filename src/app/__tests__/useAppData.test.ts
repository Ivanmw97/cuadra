import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createInMemoryRepositories } from '@/shared/testing/inMemoryRepositories';
import { useAppData } from '../composables/useAppData';
import { useTransactionStore } from '../../store/transactions';
import { useRecurringStore } from '@/features/recurring';
import { useUserStore } from '@/shared/session/user';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock('@/shared/data', () => ({ getRepositories: () => mocks.repos }));
vi.mock('@/features/spaces/services/spaces', () => ({ spacesService: {} }));

describe('carga de datos al entrar', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 20, 12));
    mocks.repos = createInMemoryRepositories();
    useUserStore().isGuestMode = true;
  });

  it('varias cargas a la vez no duplican los movimientos vencidos', async () => {
    const repos = mocks.repos as ReturnType<typeof createInMemoryRepositories>;
    await repos.recurring.add({ type: 'expense', description: 'Alquiler', categoryId: 'c1', amountCents: 80000, frequency: 'monthly', nextDate: '2026-11-05', active: true });
    const { loadAll } = useAppData();

    await Promise.all([loadAll(), loadAll(), loadAll()]);

    expect(useTransactionStore().transactions.map(t => t.date).sort()).toEqual(['2026-11-05', '2026-12-05']);
    expect((await repos.transactions.list()).length).toBe(2);
  });
});

describe('alta de una cuenta nueva', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mocks.repos = createInMemoryRepositories();
    useUserStore().isGuestMode = true;
  });

  it('cargas simultáneas no duplican categorías ni cuenta principal', async () => {
    const repos = mocks.repos as ReturnType<typeof createInMemoryRepositories>;
    const { loadAll } = useAppData();

    await Promise.all([loadAll(), loadAll()]);

    expect(await repos.categories.list()).toHaveLength(9);
    expect(await repos.accounts.list()).toHaveLength(1);
  });
});

describe('gastos fijos concurrentes', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 20, 12));
    mocks.repos = createInMemoryRepositories();
  });

  it('dos pasadas simultáneas sobre la misma regla crean cada movimiento una sola vez', async () => {
    const recurring = useRecurringStore();
    await recurring.add({ type: 'expense', description: 'Alquiler', categoryId: 'c1', amountCents: 80000, frequency: 'monthly', nextDate: '2026-11-05', active: true });
    const other = useRecurringStore();

    await Promise.all([recurring.applyDue(), other.applyDue()]);

    const repos = mocks.repos as ReturnType<typeof createInMemoryRepositories>;
    expect((await repos.transactions.list()).length).toBe(2);
  });
});
