import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useSpaceStore } from '../store/spaces';
import { useUserStore } from '@/shared/session/user';
import type { SharedExpense, Space } from '../types/Space';

const svc = vi.hoisted(() => ({
  listMine: vi.fn(),
  listInvites: vi.fn(),
  listExpenses: vi.fn(),
  create: vi.fn(),
  setLook: vi.fn(),
  leave: vi.fn(),
  remove: vi.fn(),
  invite: vi.fn(),
  cancelInvite: vi.fn(),
  accept: vi.fn(),
  decline: vi.fn(),
  updateExpense: vi.fn(),
  removeExpense: vi.fn(),
  watchMine: vi.fn(),
  watchInvites: vi.fn(),
  watchExpenses: vi.fn()
}));
vi.mock('../services/spaces', () => ({ spacesService: svc }));

const space = (id: string, extra: Partial<Space> = {}): Space => ({ id, name: id, ownerId: 'u1', memberIds: ['u1'], members: {}, invitedEmails: [], ...extra });
const expense = (id: string, date: string, extra: Partial<SharedExpense> = {}): SharedExpense => ({ id, description: id, amountCents: 1000, paidBy: 'u1', date, split: { u1: 1000 }, status: 'pending', ...extra });

describe('store de espacios', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    useUserStore().user = { id: 'u1', email: 'Ana@Test.Local', createdAt: null, providers: [], emailVerified: true };
  });

  it('sin sesión no carga nada', async () => {
    useUserStore().user = null;
    const spaces = useSpaceStore();

    await spaces.load();

    expect(svc.listMine).not.toHaveBeenCalled();
  });

  it('carga mis espacios, sus gastos ordenados y las invitaciones que aún no he aceptado', async () => {
    svc.listMine.mockResolvedValue([space('s1')]);
    svc.listInvites.mockResolvedValue([space('s2', { memberIds: ['u9'] }), space('s1')]);
    svc.listExpenses.mockResolvedValue([expense('a', '2026-12-01'), expense('b', '2026-12-09')]);
    const spaces = useSpaceStore();

    await spaces.load();

    expect(svc.listInvites).toHaveBeenCalledWith('ana@test.local');
    expect(spaces.invites.map(s => s.id)).toEqual(['s2']);
    expect(spaces.expenses.s1.map(e => e.id)).toEqual(['b', 'a']);
    expect(spaces.isLoading).toBe(false);
  });

  it('si la carga falla guarda el mensaje y deja de cargar', async () => {
    svc.listMine.mockRejectedValue(new Error('permission-denied'));
    const spaces = useSpaceStore();

    await spaces.load();

    expect(spaces.error).toBe('permission-denied');
    expect(spaces.isLoading).toBe(false);
  });

  it('refrescar no vacía la pantalla antes de tener datos nuevos', async () => {
    const spaces = useSpaceStore();
    spaces.spaces = [space('old')];
    svc.listMine.mockResolvedValue([space('new')]);
    svc.listInvites.mockResolvedValue([]);
    svc.listExpenses.mockResolvedValue([]);

    const pending = spaces.refresh();
    expect(spaces.spaces.map(s => s.id)).toEqual(['old']);
    await pending;

    expect(spaces.spaces.map(s => s.id)).toEqual(['new']);
  });

  it('crear un espacio lo añade con yo como miembro', async () => {
    svc.create.mockResolvedValue(space('nuevo'));
    const spaces = useSpaceStore();

    await spaces.create('Piso', { skin: 'a', icon: 'b', kind: 'ongoing' });

    expect(svc.create).toHaveBeenCalledWith('Piso', 'u1', { name: 'Ana', email: 'ana@test.local' }, { skin: 'a', icon: 'b', kind: 'ongoing' });
    expect(spaces.spaces.map(s => s.id)).toEqual(['nuevo']);
  });

  it('cambiar el aspecto actualiza el espacio local solo si se guardó', async () => {
    const spaces = useSpaceStore();
    spaces.spaces = [space('s1', { skin: 'viejo' })];
    svc.setLook.mockRejectedValueOnce(new Error('no'));
    expect(await spaces.setLook('s1', { skin: 'nuevo', icon: 'i', kind: 'project' })).toBe(false);
    expect(spaces.byId('s1')?.skin).toBe('viejo');

    svc.setLook.mockResolvedValueOnce(undefined);
    expect(await spaces.setLook('s1', { skin: 'nuevo', icon: 'i', kind: 'project' })).toBe(true);
    expect(spaces.byId('s1')?.skin).toBe('nuevo');
  });

  it('salir quita el espacio de la lista; borrarlo, también sus gastos', async () => {
    const spaces = useSpaceStore();
    spaces.spaces = [space('s1'), space('s2')];
    spaces.expenses = { s1: [expense('a', '2026-12-01')], s2: [] };

    await spaces.leave(spaces.spaces[0]);
    expect(spaces.spaces.map(s => s.id)).toEqual(['s2']);

    await spaces.removeSpace('s2');
    expect(spaces.spaces).toEqual([]);
    expect(spaces.expenses.s2).toBeUndefined();
  });

  it('si salir falla el espacio se queda', async () => {
    const spaces = useSpaceStore();
    spaces.spaces = [space('s1')];
    svc.leave.mockRejectedValue(new Error('sin permiso'));

    expect(await spaces.leave(spaces.spaces[0])).toBe(false);

    expect(spaces.spaces).toHaveLength(1);
    expect(spaces.error).toBe('sin permiso');
  });

  it('invitar guarda el correo en minúsculas y sin repetirlo; cancelar lo quita', async () => {
    const spaces = useSpaceStore();
    spaces.spaces = [space('s1')];

    await spaces.invite('s1', '  Bea@Test.Local ');
    await spaces.invite('s1', 'bea@test.local');
    expect(svc.invite).toHaveBeenCalledWith('s1', 'bea@test.local');
    expect(spaces.byId('s1')?.invitedEmails).toEqual(['bea@test.local']);

    await spaces.cancelInvite('s1', 'bea@test.local');
    expect(spaces.byId('s1')?.invitedEmails).toEqual([]);
  });

  it('invitar a un espacio desconocido no hace nada', async () => {
    expect(await useSpaceStore().invite('no-existe', 'x@y.es')).toBe(false);
    expect(svc.invite).not.toHaveBeenCalled();
  });

  it('aceptar una invitación vuelve a cargar; rechazarla la quita de la lista', async () => {
    svc.listMine.mockResolvedValue([space('s2')]);
    svc.listInvites.mockResolvedValue([]);
    svc.listExpenses.mockResolvedValue([]);
    const spaces = useSpaceStore();
    spaces.invites = [space('s2', { memberIds: ['u9'] }), space('s3', { memberIds: ['u9'] })];

    await spaces.accept(spaces.invites[0]);
    expect(svc.accept).toHaveBeenCalledWith('s2', 'u1', { name: 'Ana', email: 'ana@test.local' });
    expect(spaces.spaces.map(s => s.id)).toEqual(['s2']);

    spaces.invites = [space('s3', { memberIds: ['u9'] })];
    await spaces.decline(spaces.invites[0]);
    expect(svc.decline).toHaveBeenCalledWith('s3', 'ana@test.local');
    expect(spaces.invites).toEqual([]);
  });

  it('actualizar y borrar un gasto cambian la lista solo cuando el servidor lo acepta', async () => {
    const spaces = useSpaceStore();
    spaces.expenses = { s1: [expense('a', '2026-12-01'), expense('b', '2026-12-02')] };

    svc.updateExpense.mockRejectedValueOnce(new Error('no'));
    expect(await spaces.updateExpense('s1', expense('a', '2026-12-01', { status: 'paid' }))).toBe(false);
    expect(spaces.expenses.s1.find(e => e.id === 'a')?.status).toBe('pending');

    svc.updateExpense.mockResolvedValueOnce(undefined);
    await spaces.updateExpense('s1', expense('a', '2026-12-01', { status: 'paid' }));
    expect(spaces.expenses.s1.find(e => e.id === 'a')?.status).toBe('paid');

    await spaces.removeExpense('s1', 'b');
    expect(spaces.expenses.s1.map(e => e.id)).toEqual(['a']);
  });

  it('los pagos que me proponen y aún no acepté salen en la bandeja', () => {
    const spaces = useSpaceStore();
    spaces.spaces = [space('s1')];
    spaces.expenses = {
      s1: [
        expense('p1', '2026-12-01', { paidBy: 'u2', split: { u1: 500 }, payment: { to: 'u1', state: 'proposed' } }),
        expense('p2', '2026-12-02', { paidBy: 'u2', split: { u1: 500 }, payment: { to: 'u1', state: 'accepted' } }),
        expense('p3', '2026-12-03', { paidBy: 'u1', split: { u2: 500 }, payment: { to: 'u2', state: 'proposed' } })
      ]
    };

    expect(spaces.incomingPayments.map(p => p.expense.id)).toEqual(['p1']);
  });
});

describe('escucha en directo', () => {
  let mineListener: (spaces: Space[], pending: Set<string>) => void;
  let inviteListener: (spaces: Space[]) => void;
  const expenseListeners = new Map<string, { data: (items: SharedExpense[]) => void; error: (e: Error) => void }>();
  const stops = { mine: vi.fn(), invites: vi.fn(), expenses: new Map<string, ReturnType<typeof vi.fn>>() };

  // La escucha guarda sus funciones de parada fuera del store: se corta al acabar cada test.
  afterEach(() => useSpaceStore().stopSync());

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    expenseListeners.clear();
    stops.expenses.clear();
    useUserStore().user = { id: 'u1', email: 'ana@test.local', createdAt: null, providers: [], emailVerified: true };
    svc.watchMine.mockImplementation((_id: string, onData: typeof mineListener) => {
      mineListener = onData;
      return stops.mine;
    });
    svc.watchInvites.mockImplementation((_email: string, onData: typeof inviteListener) => {
      inviteListener = onData;
      return stops.invites;
    });
    svc.watchExpenses.mockImplementation((id: string, data: (items: SharedExpense[]) => void, error: (e: Error) => void) => {
      expenseListeners.set(id, { data, error });
      const stop = vi.fn();
      stops.expenses.set(id, stop);
      return stop;
    });
  });

  it('escucha los gastos de cada espacio confirmado, no los de uno recién creado', () => {
    const spaces = useSpaceStore();
    spaces.startSync();

    mineListener([space('s1'), space('nuevo')], new Set(['nuevo']));

    expect([...expenseListeners.keys()]).toEqual(['s1']);
    expenseListeners.get('s1')?.data([expense('a', '2026-12-01'), expense('b', '2026-12-05')]);
    expect(spaces.expenses.s1.map(e => e.id)).toEqual(['b', 'a']);
  });

  it('cuando el servidor confirma el espacio nuevo empieza a escuchar sus gastos', () => {
    const spaces = useSpaceStore();
    spaces.startSync();
    mineListener([space('nuevo')], new Set(['nuevo']));

    mineListener([space('nuevo')], new Set());

    expect([...expenseListeners.keys()]).toEqual(['nuevo']);
    expect(spaces.spaces).toHaveLength(1);
  });

  it('un espacio que desaparece deja de escucharse y se olvidan sus gastos', () => {
    const spaces = useSpaceStore();
    spaces.startSync();
    mineListener([space('s1'), space('s2')], new Set());
    expenseListeners.get('s2')?.data([expense('a', '2026-12-01')]);

    mineListener([space('s1')], new Set());

    expect(stops.expenses.get('s2')).toHaveBeenCalled();
    expect(spaces.expenses.s2).toBeUndefined();
  });

  it('las invitaciones no incluyen los espacios de los que ya soy miembro', () => {
    const spaces = useSpaceStore();
    spaces.startSync();

    inviteListener([space('s1', { memberIds: ['u1'] }), space('s9', { memberIds: ['u9'] })]);

    expect(spaces.invites.map(s => s.id)).toEqual(['s9']);
  });

  it('si se pierde la conexión con los gastos se avisa y se reintenta con el siguiente cambio', () => {
    const spaces = useSpaceStore();
    spaces.startSync();
    mineListener([space('s1')], new Set());

    expenseListeners.get('s1')?.error(new Error('Se cortó'));
    expect(spaces.error).toBe('Se cortó');
    mineListener([space('s1')], new Set());

    expect(svc.watchExpenses).toHaveBeenCalledTimes(2);
  });

  it('parar la escucha detiene todo y volver a empezar no deja escuchas duplicadas', () => {
    const spaces = useSpaceStore();
    spaces.startSync();
    mineListener([space('s1')], new Set());

    spaces.startSync();

    expect(stops.mine).toHaveBeenCalledTimes(1);
    expect(stops.invites).toHaveBeenCalledTimes(1);
    expect(stops.expenses.get('s1')).toHaveBeenCalledTimes(1);
    spaces.stopSync();
  });

  it('sin sesión no escucha nada', () => {
    useUserStore().user = null;

    useSpaceStore().startSync();

    expect(svc.watchMine).not.toHaveBeenCalled();
  });
});
