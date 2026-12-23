import { describe, it, expect, beforeEach } from 'vitest';
import { createLocalRepository } from '../local';

interface Item {
  id?: string;
  name: string;
}

describe('local repository', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists items across instances using the same key', async () => {
    const created = await createLocalRepository<Item>('items').add({ name: 'one' });

    const items = await createLocalRepository<Item>('items').list();

    expect(items).toEqual([created]);
    expect(created.id).toBeTruthy();
  });

  it('updates and removes by id', async () => {
    const repo = createLocalRepository<Item>('items');
    const a = await repo.add({ name: 'a' });
    const b = await repo.add({ name: 'b' });

    await repo.update({ ...a, name: 'a2' });
    await repo.remove(b.id as string);

    expect(await repo.list()).toEqual([{ id: a.id, name: 'a2' }]);
  });

  it('keeps data separated by key', async () => {
    await createLocalRepository<Item>('one').add({ name: 'x' });

    expect(await createLocalRepository<Item>('two').list()).toEqual([]);
  });

  it('set con el mismo id reemplaza en vez de duplicar', async () => {
    const repo = createLocalRepository<Item>('items');

    await repo.set('fixed', { name: 'first' });
    await repo.set('fixed', { name: 'second' });

    expect(await repo.list()).toEqual([{ id: 'fixed', name: 'second' }]);
  });

  it('modify aplica el cambio sobre lo guardado y no escribe si no hay cambio', async () => {
    const repo = createLocalRepository<Item & { qty?: number }>('items');
    await repo.set('a', { name: 'a', qty: 1 });

    expect(await repo.modify('a', current => ({ name: current.name, qty: (current.qty ?? 0) + 2 }))).toEqual({ id: 'a', name: 'a', qty: 3 });
    expect(await repo.modify('a', () => null)).toBeNull();
    expect(await repo.modify('no-existe', () => ({ name: 'x' }))).toBeNull();
    expect(await repo.list()).toEqual([{ id: 'a', name: 'a', qty: 3 }]);
  });
});
