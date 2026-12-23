import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createFirestoreRepository } from '../firestore';

// Firestore falso con memoria: guarda documentos en un mapa y ejecuta las transacciones al momento.
const fs = vi.hoisted(() => {
  const store = new Map<string, Record<string, unknown>>();
  let counter = 0;
  const transaction = {
    get: async (ref: { path: string }) => ({ exists: () => store.has(ref.path), data: () => store.get(ref.path) }),
    set: (ref: { path: string }, data: Record<string, unknown>) => void store.set(ref.path, data)
  };
  return {
    store,
    collection: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
    doc: (parent: { path: string }, id: string) => ({ path: `${parent.path}/${id}` }),
    getDocs: async (col: { path: string }) => ({ docs: [...store.entries()].filter(([k]) => k.startsWith(`${col.path}/`)).map(([k, v]) => ({ id: k.slice(col.path.length + 1), data: () => v })) }),
    addDoc: async (col: { path: string }, data: Record<string, unknown>) => {
      const id = `auto-${++counter}`;
      store.set(`${col.path}/${id}`, data);
      return { id };
    },
    setDoc: async (ref: { path: string }, data: Record<string, unknown>) => void store.set(ref.path, data),
    deleteDoc: async (ref: { path: string }) => void store.delete(ref.path),
    runTransaction: async (_db: unknown, work: (t: typeof transaction) => Promise<unknown>) => work(transaction)
  };
});
vi.mock('firebase/firestore', () => fs);
vi.mock('../firebase', () => ({ db: {} }));

interface Item { id?: string; name: string; qty?: number }

describe('repositorio de Firestore', () => {
  beforeEach(() => fs.store.clear());

  it('guarda bajo el usuario y la colección y lista con el id del documento', async () => {
    const repo = createFirestoreRepository<Item>('u1', 'goals');

    const created = await repo.add({ name: 'a' });

    expect(fs.store.has(`users/u1/goals/${created.id}`)).toBe(true);
    expect(await repo.list()).toEqual([{ name: 'a', id: created.id }]);
  });

  it('no mezcla colecciones ni usuarios', async () => {
    await createFirestoreRepository<Item>('u1', 'goals').add({ name: 'a' });

    expect(await createFirestoreRepository<Item>('u2', 'goals').list()).toEqual([]);
    expect(await createFirestoreRepository<Item>('u1', 'debts').list()).toEqual([]);
  });

  it('set con el mismo id reemplaza, update exige id y remove borra', async () => {
    const repo = createFirestoreRepository<Item>('u1', 'goals');

    await repo.set('fijo', { name: 'uno' });
    await repo.set('fijo', { name: 'dos' });
    expect(await repo.list()).toEqual([{ name: 'dos', id: 'fijo' }]);

    await repo.update({ id: 'fijo', name: 'tres' });
    expect((await repo.list())[0].name).toBe('tres');
    await expect(repo.update({ name: 'sin id' })).rejects.toThrow('without id');

    await repo.remove('fijo');
    expect(await repo.list()).toEqual([]);
  });

  it('modify aplica el cambio sobre lo guardado y devuelve el resultado', async () => {
    const repo = createFirestoreRepository<Item>('u1', 'goals');
    await repo.set('g', { name: 'a', qty: 1 });

    const result = await repo.modify('g', current => ({ name: current.name, qty: (current.qty ?? 0) + 5 }));

    expect(result).toEqual({ name: 'a', qty: 6, id: 'g' });
    expect((await repo.list())[0].qty).toBe(6);
  });

  it('modify no escribe si el cambio devuelve null o el documento no existe', async () => {
    const repo = createFirestoreRepository<Item>('u1', 'goals');
    await repo.set('g', { name: 'a', qty: 1 });

    expect(await repo.modify('g', () => null)).toBeNull();
    expect(await repo.modify('no-existe', () => ({ name: 'x' }))).toBeNull();
    expect((await repo.list())[0].qty).toBe(1);
  });
});
