import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useUserStore } from '@/shared/session/user';
import { useTransactionStore } from '@/features/transactions';
import { useSpaceStore } from '@/features/spaces';
import { useAuth } from '../composables/useAuth';

const mocks = vi.hoisted(() => ({
  signInWithEmail: vi.fn(),
  signInWithEmailLink: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOut: vi.fn(),
  currentUser: vi.fn(),
  onChange: vi.fn(),
  ensure: vi.fn(),
  stopSync: vi.fn()
}));

vi.mock('../services/auth', () => ({
  authService: {
    signInWithEmail: mocks.signInWithEmail,
    signInWithEmailLink: mocks.signInWithEmailLink,
    signInWithGoogle: mocks.signInWithGoogle,
    signOut: mocks.signOut,
    currentUser: mocks.currentUser,
    onChange: mocks.onChange
  }
}));
vi.mock('@/shared/data/profile', () => ({ profileService: { save: vi.fn(), ensure: mocks.ensure } }));
vi.mock('@/features/spaces/services/spaces', () => ({ spacesService: {} }));
vi.mock('@/shared/data', () => ({ getRepositories: () => null }));

const user = { id: 'u1', email: 'ana@test.local', createdAt: null, providers: ['password'], emailVerified: true };

function dirtyGuestData() {
  localStorage.setItem('guestMode', 'true');
  localStorage.setItem('guest_transactions', '[{"id":"t"}]');
  localStorage.setItem('guest_profile', '{}');
  localStorage.setItem('userProfile', '{}');
}

describe('acciones de sesión', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('entrar con contraseña deja la sesión y borra los datos de invitado', async () => {
    mocks.signInWithEmail.mockResolvedValue(user);
    dirtyGuestData();
    useUserStore().isGuestMode = true;
    useTransactionStore().transactions = [{ id: 't', type: 'expense', description: 'x', categoryId: 'c', amountCents: 1, date: '2026-12-01' }];

    const result = await useAuth().signIn('ana@test.local', 'secreto-123', false);

    expect(result).toEqual({ success: true });
    expect(mocks.signInWithEmail).toHaveBeenCalledWith('ana@test.local', 'secreto-123', false);
    expect(useUserStore()).toMatchObject({ user, isGuestMode: false, isLoading: false });
    expect(localStorage.getItem('guest_transactions')).toBeNull();
    expect(localStorage.getItem('guestMode')).toBeNull();
    expect(useTransactionStore().transactions).toEqual([]);
  });

  it('si entrar falla devuelve el mensaje y no toca los datos de invitado', async () => {
    mocks.signInWithEmail.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/invalid-credential' }));
    dirtyGuestData();

    const result = await useAuth().signIn('ana@test.local', 'mal');

    expect(result).toEqual({ success: false, error: 'Correo o contraseña incorrectos.' });
    expect(localStorage.getItem('guest_transactions')).not.toBeNull();
    expect(useUserStore().user).toBeNull();
    expect(useUserStore().isLoading).toBe(false);
  });

  it('entrar con Google separa nombre y apellidos y crea la ficha si falta', async () => {
    mocks.signInWithGoogle.mockResolvedValue({ user, displayName: 'Ana María Pérez Gil' });

    const result = await useAuth().signInWithGoogle();

    expect(result).toEqual({ success: true });
    expect(mocks.ensure).toHaveBeenCalledWith('u1', expect.objectContaining({ first_name: 'Ana', last_name: 'María Pérez Gil' }));
  });

  it('entrar con Google sin nombre deja los campos vacíos', async () => {
    mocks.signInWithGoogle.mockResolvedValue({ user, displayName: null });

    await useAuth().signInWithGoogle();

    expect(mocks.ensure).toHaveBeenCalledWith('u1', expect.objectContaining({ first_name: null, last_name: null }));
  });

  it('entrar con el enlace del correo crea la ficha sin pisar la que exista', async () => {
    mocks.signInWithEmailLink.mockResolvedValue(user);

    const result = await useAuth().signInWithEmailLink('ana@test.local', 'https://app/auth?oobCode=1');

    expect(result).toEqual({ success: true });
    expect(mocks.ensure).toHaveBeenCalledWith('u1', expect.objectContaining({ first_name: null }));
    expect(useUserStore().user).toEqual(user);
  });

  it('un enlace caducado devuelve su mensaje', async () => {
    mocks.signInWithEmailLink.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/expired-action-code' }));

    const result = await useAuth().signInWithEmailLink('ana@test.local', 'https://app/auth');

    expect(result).toEqual({ success: false, error: 'El enlace ha caducado. Pide uno nuevo.' });
  });

  it('cerrar sesión limpia el usuario, el almacenamiento local y los datos en memoria', async () => {
    mocks.signOut.mockResolvedValue(undefined);
    useUserStore().user = user;
    dirtyGuestData();
    const spaces = useSpaceStore();
    spaces.spaces = [{ id: 's', name: 'Piso', ownerId: 'u1', memberIds: ['u1'], members: {}, invitedEmails: [] }];

    const result = await useAuth().signOut();

    expect(result).toEqual({ success: true });
    expect(useUserStore().user).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(spaces.spaces).toEqual([]);
  });

  it('si cerrar sesión falla, la sesión sigue y se avisa', async () => {
    mocks.signOut.mockRejectedValue(new Error('sin red'));
    useUserStore().user = user;

    const result = await useAuth().signOut();

    expect(result).toEqual({ success: false, error: 'sin red' });
    expect(useUserStore().user).toEqual(user);
  });

  it('entrar como invitado vacía lo que hubiera en memoria y recuerda el modo', async () => {
    useUserStore().user = user;

    await useAuth().setGuestMode(true);

    expect(useUserStore()).toMatchObject({ user: null, isGuestMode: true });
    expect(localStorage.getItem('guestMode')).toBe('true');
  });

  it('salir del modo invitado conserva los datos locales hasta que se entre con una cuenta', async () => {
    dirtyGuestData();
    useUserStore().isGuestMode = true;

    await useAuth().setGuestMode(false);

    expect(useUserStore().isGuestMode).toBe(false);
    expect(localStorage.getItem('guestMode')).toBe('false');
    expect(localStorage.getItem('guest_transactions')).not.toBeNull();
  });
});

describe('restaurar la sesión', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    localStorage.clear();
    vi.resetModules();
  });

  it('con el modo invitado guardado no consulta la cuenta', async () => {
    const { useAuth: fresh } = await import('../composables/useAuth');
    localStorage.setItem('guestMode', 'true');

    await fresh().initialize();

    expect(mocks.currentUser).not.toHaveBeenCalled();
    expect(useUserStore().isGuestMode).toBe(true);
  });

  it('restaura la cuenta una sola vez aunque se pida varias', async () => {
    const { useAuth: fresh } = await import('../composables/useAuth');
    mocks.currentUser.mockResolvedValue(user);

    await Promise.all([fresh().initialize(), fresh().initialize()]);

    expect(mocks.currentUser).toHaveBeenCalledTimes(1);
    expect(useUserStore().user).toEqual(user);
    expect(useUserStore().isLoading).toBe(false);
  });

  it('los cambios de sesión del servidor se reflejan salvo en modo invitado', async () => {
    const { useAuth: fresh } = await import('../composables/useAuth');
    mocks.currentUser.mockResolvedValue(null);
    await fresh().initialize();
    const listener = mocks.onChange.mock.calls[0][0] as (u: typeof user | null) => void;

    listener(user);
    expect(useUserStore().user).toEqual(user);

    useUserStore().isGuestMode = true;
    listener(null);
    expect(useUserStore().user).toEqual(user);
  });

  it('un fallo al restaurar no rompe el arranque', async () => {
    const { useAuth: fresh } = await import('../composables/useAuth');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.currentUser.mockRejectedValue(new Error('sin red'));

    await expect(fresh().initialize()).resolves.toBeUndefined();

    expect(useUserStore().isLoading).toBe(false);
    spy.mockRestore();
  });
});
