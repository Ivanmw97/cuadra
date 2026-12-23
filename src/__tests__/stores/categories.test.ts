import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createInMemoryRepositories } from '@/shared/testing/inMemoryRepositories';
import { useCategoryStore } from '../../store/categories';
import { DEFAULT_CATEGORIES } from '../../lib/defaults';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock('@/shared/data', () => ({ getRepositories: () => mocks.repos }));

describe('store de categorías', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mocks.repos = createInMemoryRepositories();
  });

  it('siembra las categorías por defecto la primera vez', async () => {
    const store = useCategoryStore();
    await store.load();

    expect(store.categories).toHaveLength(DEFAULT_CATEGORIES.length);
    expect(store.ofType('income').length).toBeGreaterThan(0);
  });

  it('no vuelve a sembrar si ya hay categorías', async () => {
    const store = useCategoryStore();
    await store.load();
    await store.load();

    expect(store.categories).toHaveLength(DEFAULT_CATEGORIES.length);
  });
});
