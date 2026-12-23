import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createInMemoryRepositories } from '@/shared/testing/inMemoryRepositories';
import { useAccountStore } from '../../store/accounts';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock('@/shared/data', () => ({ getRepositories: () => mocks.repos }));

describe('sembrado de la cuenta principal', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mocks.repos = createInMemoryRepositories();
  });

  it('dos cargas simultáneas de cuentas dejan una sola cuenta principal', async () => {
    const repos = mocks.repos as ReturnType<typeof createInMemoryRepositories>;
    const store = useAccountStore();

    await Promise.all([store.load(), store.load()]);

    expect(await repos.accounts.list()).toHaveLength(1);
    expect(store.accounts).toHaveLength(1);
  });
});
