import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createInMemoryRepositories } from '../helpers/inMemoryRepositories';
import { useCategoryStore } from '../../store/categories';
import { useAccountStore } from '../../store/accounts';
import { DEFAULT_CATEGORIES } from '../../lib/defaults';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock('../../repositories', () => ({ getRepositories: () => mocks.repos }));

describe('sembrado de la primera vez', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mocks.repos = createInMemoryRepositories();
  });

  it('dos cargas simultáneas de categorías dejan una sola copia de cada una', async () => {
    const repos = mocks.repos as ReturnType<typeof createInMemoryRepositories>;
    const store = useCategoryStore();

    await Promise.all([store.load(), store.load()]);

    expect(await repos.categories.list()).toHaveLength(DEFAULT_CATEGORIES.length);
    expect(store.categories).toHaveLength(DEFAULT_CATEGORIES.length);
  });

  it('dos cargas simultáneas de cuentas dejan una sola cuenta principal', async () => {
    const repos = mocks.repos as ReturnType<typeof createInMemoryRepositories>;
    const store = useAccountStore();

    await Promise.all([store.load(), store.load()]);

    expect(await repos.accounts.list()).toHaveLength(1);
    expect(store.accounts).toHaveLength(1);
  });

  it('dos dispositivos que siembran a la vez no duplican (las cargas no se comparten)', async () => {
    const repos = mocks.repos as ReturnType<typeof createInMemoryRepositories>;
    const first = useCategoryStore();
    setActivePinia(createPinia());
    const second = useCategoryStore();

    await Promise.all([first.load(), second.load()]);

    expect(await repos.categories.list()).toHaveLength(DEFAULT_CATEGORIES.length);
  });
});
