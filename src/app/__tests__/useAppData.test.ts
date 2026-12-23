import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createInMemoryRepositories } from '@/shared/testing/inMemoryRepositories';
import { useAppData } from '../composables/useAppData';
import { useTransactionStore } from '@/features/transactions';
import { useRecurringStore } from '@/features/recurring';
import { useUserStore } from '@/shared/session/user';
import { useToast } from '@/shared/composables/useToast';
import { useGoalStore } from '@/features/goals';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock('@/shared/data', () => ({ getRepositories: () => mocks.repos }));
vi.mock('@/features/spaces/services/spaces', () => ({
  spacesService: {
    listMine: async () => [],
    listInvites: async () => [],
    watchMine: () => () => undefined,
    watchInvites: () => () => undefined,
    watchExpenses: () => () => undefined
  }
}));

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

describe('cómo se reparte la carga', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 20, 12));
    mocks.repos = createInMemoryRepositories();
    useUserStore().isGuestMode = true;
    useToast().toasts.splice(0);
  });

  it('una carga que ya terminó no bloquea la siguiente', async () => {
    const repos = mocks.repos as ReturnType<typeof createInMemoryRepositories>;
    const { loadAll } = useAppData();
    await loadAll();
    await repos.recurring.add({ type: 'expense', description: 'Gym', categoryId: 'c1', amountCents: 3000, frequency: 'monthly', nextDate: '2026-12-01', active: true });

    await loadAll();

    expect((await repos.transactions.list()).map(t => t.date)).toEqual(['2026-12-01']);
  });

  it('si cambia la persona mientras se carga, la nueva carga no se mezcla con la anterior', async () => {
    const { loadAll } = useAppData();
    const guest = loadAll();
    useUserStore().isGuestMode = false;
    useUserStore().user = { id: 'u1', email: 'a@x.es', createdAt: null, providers: [], emailVerified: true };

    const account = loadAll();

    expect(account).not.toBe(guest);
    await Promise.all([guest, account]);
  });

  it('avisa de lo que se aplicó solo: un movimiento recurrente y las aportaciones a metas', async () => {
    const repos = mocks.repos as ReturnType<typeof createInMemoryRepositories>;
    await repos.recurring.add({ type: 'expense', description: 'Gym', categoryId: 'c1', amountCents: 3000, frequency: 'monthly', nextDate: '2026-12-01', active: true });
    await repos.goals.add({ name: 'Viaje', targetCents: 100000, savedCents: 0, color: 1, monthlyCents: 5000, contribDay: 5, closedThrough: '2026-10' });
    const { loadAll } = useAppData();

    await loadAll();

    const messages = useToast().toasts.map(t => t.message);
    expect(messages).toContain('Se han aplicado 2 cargos y aportaciones');
    expect(messages).toContain('Se ha añadido 1 movimiento recurrente');
    expect(useGoalStore().goals[0].savedCents).toBe(10000);
  });
});
