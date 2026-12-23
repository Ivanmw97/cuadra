import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createInMemoryRepositories } from '@/shared/testing/inMemoryRepositories';
import { useGoalStore } from '../store/goals';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock('@/shared/data', () => ({ getRepositories: () => mocks.repos }));

type Repos = ReturnType<typeof createInMemoryRepositories>;

const goal = { name: 'Viaje', targetCents: 100000, savedCents: 10000, color: 1, monthlyCents: 5000, contribDay: 5, closedThrough: '2026-10' };

describe('aportaciones fijas a metas', () => {
  let repos: Repos;

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 20, 12));
    repos = createInMemoryRepositories();
    mocks.repos = repos;
  });

  it('suma lo vencido y deja un movimiento por mes', async () => {
    const saved = await repos.goals.add(goal);
    const store = useGoalStore();
    await store.load();

    const created = await store.applyDue();

    expect(created).toBe(2);
    const stored = (await repos.goals.list())[0];
    expect(stored).toMatchObject({ id: saved.id, savedCents: 20000, closedThrough: '2026-12' });
    expect((await repos.transactions.list()).map(t => t.date).sort()).toEqual(['2026-11-05', '2026-12-05']);
  });

  it('no pisa un ahorro que otra pestaña apuntó mientras tanto', async () => {
    await repos.goals.add(goal);
    const store = useGoalStore();
    await store.load();
    // Otra pestaña suma 7,00 € a mano después de que esta cargara la meta.
    const current = (await repos.goals.list())[0];
    await repos.goals.update({ ...current, savedCents: current.savedCents + 700 });

    await store.applyDue();

    expect((await repos.goals.list())[0].savedCents).toBe(10000 + 700 + 10000);
  });

  it('dos pestañas con la meta cargada antes suman una sola vez', async () => {
    await repos.goals.add(goal);
    const first = useGoalStore();
    await first.load();
    setActivePinia(createPinia());
    const second = useGoalStore();
    await second.load();

    await Promise.all([first.applyDue(), second.applyDue()]);

    expect((await repos.goals.list())[0].savedCents).toBe(20000);
    expect(await repos.transactions.list()).toHaveLength(2);
  });

  it('la tienda refleja lo guardado, no lo que tenía cargado', async () => {
    await repos.goals.add(goal);
    const store = useGoalStore();
    await store.load();
    const current = (await repos.goals.list())[0];
    await repos.goals.update({ ...current, savedCents: current.savedCents + 700 });

    await store.applyDue();

    expect(store.goals[0].savedCents).toBe(20700);
  });
});
