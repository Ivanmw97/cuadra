import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { createInMemoryRepositories } from '@/shared/testing/inMemoryRepositories';
import { useTransactionStore } from '../../store/transactions';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock('@/shared/data', () => ({ getRepositories: () => mocks.repos }));

const sample = { type: 'expense' as const, description: 'Café', categoryId: 'c1', amountCents: 250, date: '2026-12-01' };

describe('store de movimientos', () => {
  let repos: ReturnType<typeof createInMemoryRepositories>;

  beforeEach(() => {
    setActivePinia(createPinia());
    repos = createInMemoryRepositories();
    mocks.repos = repos;
  });

  it('añade un movimiento y lo deja ordenado por fecha descendente', async () => {
    const store = useTransactionStore();
    await store.add({ ...sample, date: '2026-01-05' });
    await store.add({ ...sample, date: '2026-03-01' });

    expect(store.transactions.map(t => t.date)).toEqual(['2026-03-01', '2026-01-05']);
  });

  it('actualiza y borra', async () => {
    const store = useTransactionStore();
    const created = await store.add(sample);
    if (!created) throw new Error('no se creó');

    await store.update({ ...created, description: 'Café con leche' });
    expect(store.transactions[0].description).toBe('Café con leche');

    await store.remove(created.id);
    expect(store.transactions).toHaveLength(0);
  });

  it('filtra por mes', async () => {
    const store = useTransactionStore();
    await store.add({ ...sample, date: '2026-11-30' });
    await store.add({ ...sample, date: '2026-12-01' });

    expect(store.byMonth('2026-12')).toHaveLength(1);
  });

  it('no toca el estado y expone el error cuando falla el guardado', async () => {
    const store = useTransactionStore();
    repos.transactions.failWith(Object.assign(new Error('boom'), { code: 'permission-denied' }));

    const created = await store.add(sample);

    expect(created).toBeUndefined();
    expect(store.transactions).toHaveLength(0);
    expect(store.error).toBe('No tienes permiso para hacer esto.');
  });

  it('carga ordenado y no hace nada sin sesión', async () => {
    const store = useTransactionStore();
    await repos.transactions.add({ ...sample, description: 'a', date: '2026-01-05' });
    await repos.transactions.add({ ...sample, description: 'b', date: '2026-03-01' });
    await store.load();
    expect(store.transactions.map(t => t.description)).toEqual(['b', 'a']);

    mocks.repos = null;
    await store.load();
    expect(store.transactions).toEqual([]);
    expect(store.error).toBe('');
  });
});
