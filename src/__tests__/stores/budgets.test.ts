import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createInMemoryRepositories } from '../helpers/inMemoryRepositories';
import { useBudgetStore } from '../../store/budgets';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock('../../repositories', () => ({ getRepositories: () => mocks.repos }));

describe('store de presupuestos', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mocks.repos = createInMemoryRepositories();
  });

  it('añade, actualiza y borra', async () => {
    const store = useBudgetStore();
    const created = await store.add({ categoryId: 'c1', limitCents: 10000 });
    if (!created) throw new Error('no se creó');
    expect(store.budgets).toHaveLength(1);

    await store.update({ ...created, limitCents: 20000 });
    expect(store.budgets[0].limitCents).toBe(20000);

    await store.remove(created.id);
    expect(store.budgets).toHaveLength(0);
  });
});
