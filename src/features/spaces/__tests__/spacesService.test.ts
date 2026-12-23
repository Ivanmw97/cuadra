import { describe, it, expect, beforeEach, vi } from 'vitest';
import { spacesService } from '../services/spaces';

// Firestore falso: cada función devuelve un objeto que describe la operación, sin salir nunca a la red.
const fs = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, ...path: string[]) => ({ path: path.join('/') })),
  doc: vi.fn((parent: { path: string }, id?: string) => ({ path: id ? `${parent.path}/${id}` : parent.path })),
  query: vi.fn((col: unknown, ...constraints: unknown[]) => ({ col, constraints })),
  where: vi.fn((field: string, op: string, value: unknown) => ({ field, op, value })),
  addDoc: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  getDocs: vi.fn(),
  onSnapshot: vi.fn(),
  arrayUnion: vi.fn((...values: unknown[]) => ({ union: values })),
  arrayRemove: vi.fn((...values: unknown[]) => ({ remove: values }))
}));
vi.mock('firebase/firestore', () => fs);
vi.mock('@/shared/data/firebase', () => ({ db: {} }));

const docOf = (id: string, data: Record<string, unknown>) => ({ id, data: () => data, ref: { path: `x/${id}` } });

describe('servicio de espacios', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lista mis espacios y las invitaciones por correo en minúsculas', async () => {
    fs.getDocs.mockResolvedValue({ docs: [docOf('s1', { name: 'Piso' })] });

    expect(await spacesService.listMine('u1')).toEqual([{ name: 'Piso', id: 's1' }]);
    expect(fs.where).toHaveBeenCalledWith('memberIds', 'array-contains', 'u1');

    await spacesService.listInvites('Ana@Test.Local');
    expect(fs.where).toHaveBeenCalledWith('invitedEmails', 'array-contains', 'ana@test.local');
  });

  it('crea el espacio con su dueño como único miembro y sin invitaciones', async () => {
    fs.addDoc.mockResolvedValue({ id: 'nuevo' });

    const space = await spacesService.create('Piso', 'u1', { name: 'ana', email: 'a@x.es' }, { skin: 's', icon: 'i', kind: 'ongoing' });

    expect(fs.addDoc).toHaveBeenCalledWith({ path: 'spaces' }, expect.objectContaining({ ownerId: 'u1', memberIds: ['u1'], invitedEmails: [], members: { u1: { name: 'ana', email: 'a@x.es' } } }));
    expect(space.id).toBe('nuevo');
  });

  it('invitar y cancelar usan el correo en minúsculas', async () => {
    await spacesService.invite('s1', 'Bea@Test.Local');
    expect(fs.updateDoc).toHaveBeenLastCalledWith({ path: 'spaces/s1' }, { invitedEmails: { union: ['bea@test.local'] } });

    await spacesService.cancelInvite('s1', 'Bea@Test.Local');
    expect(fs.updateDoc).toHaveBeenLastCalledWith({ path: 'spaces/s1' }, { invitedEmails: { remove: ['bea@test.local'] } });
  });

  it('aceptar me añade como miembro con mi ficha y consume mi invitación', async () => {
    await spacesService.accept('s1', 'u2', { name: 'bea', email: 'Bea@Test.Local' });

    expect(fs.updateDoc).toHaveBeenCalledWith({ path: 'spaces/s1' }, {
      memberIds: { union: ['u2'] },
      'members.u2': { name: 'bea', email: 'Bea@Test.Local' },
      invitedEmails: { remove: ['bea@test.local'] }
    });
  });

  it('rechazar solo quita mi invitación', async () => {
    await spacesService.decline('s1', 'Bea@Test.Local');

    expect(fs.updateDoc).toHaveBeenCalledWith({ path: 'spaces/s1' }, { invitedEmails: { remove: ['bea@test.local'] } });
  });

  it('al salir el dueño con más miembros, el espacio pasa al siguiente', async () => {
    await spacesService.leave({ id: 's1', name: 'x', ownerId: 'u1', memberIds: ['u1', 'u2'], members: {}, invitedEmails: [] }, 'u1');

    expect(fs.updateDoc).toHaveBeenCalledWith({ path: 'spaces/s1' }, { memberIds: { remove: ['u1'] }, ownerId: 'u2' });
  });

  it('al salir un miembro, el dueño no cambia; si se va el último no hay a quién pasarlo', async () => {
    await spacesService.leave({ id: 's1', name: 'x', ownerId: 'u1', memberIds: ['u1', 'u2'], members: {}, invitedEmails: [] }, 'u2');
    expect(fs.updateDoc).toHaveBeenLastCalledWith({ path: 'spaces/s1' }, { memberIds: { remove: ['u2'] } });

    await spacesService.leave({ id: 's1', name: 'x', ownerId: 'u1', memberIds: ['u1'], members: {}, invitedEmails: [] }, 'u1');
    expect(fs.updateDoc).toHaveBeenLastCalledWith({ path: 'spaces/s1' }, { memberIds: { remove: ['u1'] } });
  });

  it('borrar el espacio borra antes sus gastos', async () => {
    fs.getDocs.mockResolvedValue({ docs: [docOf('e1', {}), docOf('e2', {})] });
    const order: string[] = [];
    fs.deleteDoc.mockImplementation(async (ref: { path: string }) => void order.push(ref.path));

    await spacesService.remove('s1');

    expect(order).toEqual(['x/e1', 'x/e2', 'spaces/s1']);
  });

  it('los gastos se guardan sin su id y con él se recuperan', async () => {
    fs.addDoc.mockResolvedValue({ id: 'e9' });
    const base = { description: 'Luz', amountCents: 1000, paidBy: 'u1', date: '2026-12-01', split: { u1: 1000 }, status: 'pending' as const };

    expect(await spacesService.addExpense('s1', base)).toEqual({ ...base, id: 'e9' });
    expect(fs.addDoc).toHaveBeenCalledWith({ path: 'spaces/s1/expenses' }, base);

    await spacesService.updateExpense('s1', { ...base, id: 'e9' });
    expect(fs.setDoc).toHaveBeenCalledWith({ path: 'spaces/s1/expenses/e9' }, base);

    await spacesService.removeExpense('s1', 'e9');
    expect(fs.deleteDoc).toHaveBeenCalledWith({ path: 'spaces/s1/expenses/e9' });

    fs.getDocs.mockResolvedValue({ docs: [docOf('e9', base)] });
    expect(await spacesService.listExpenses('s1')).toEqual([{ ...base, id: 'e9' }]);
  });

  it('la escucha de espacios marca los que aún no confirmó el servidor', () => {
    const stop = vi.fn();
    fs.onSnapshot.mockImplementation((_q: unknown, _opts: unknown, next: (snap: unknown) => void) => {
      next({ docs: [{ ...docOf('s1', { name: 'A' }), metadata: { hasPendingWrites: true } }, { ...docOf('s2', { name: 'B' }), metadata: { hasPendingWrites: false } }] });
      return stop;
    });
    const onData = vi.fn();

    const unsubscribe = spacesService.watchMine('u1', onData, vi.fn());

    expect(onData).toHaveBeenCalledWith([{ name: 'A', id: 's1' }, { name: 'B', id: 's2' }], new Set(['s1']));
    expect(unsubscribe).toBe(stop);
  });

  it('las escuchas de gastos e invitaciones convierten los documentos', () => {
    fs.onSnapshot.mockImplementation((_q: unknown, next: (snap: unknown) => void) => {
      next({ docs: [docOf('e1', { description: 'Luz' })] });
      return vi.fn();
    });
    const onExpenses = vi.fn();
    const onInvites = vi.fn();

    spacesService.watchExpenses('s1', onExpenses, vi.fn());
    spacesService.watchInvites('Ana@Test.Local', onInvites, vi.fn());

    expect(onExpenses).toHaveBeenCalledWith([{ description: 'Luz', id: 'e1' }]);
    expect(onInvites).toHaveBeenCalledWith([{ description: 'Luz', id: 'e1' }]);
    expect(fs.where).toHaveBeenCalledWith('invitedEmails', 'array-contains', 'ana@test.local');
  });
});
