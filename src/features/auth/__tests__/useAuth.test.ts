import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useUserStore } from '@/shared/session/user';
import { useAuth } from '../composables/useAuth';

const mocks = vi.hoisted(() => ({
  signUpWithEmail: vi.fn(),
  sendVerification: vi.fn(),
  save: vi.fn()
}));

vi.mock('../services/auth', () => ({
  authService: {
    signUpWithEmail: mocks.signUpWithEmail,
    sendVerification: mocks.sendVerification,
    onChange: () => () => undefined,
    currentUser: async () => null
  }
}));
vi.mock('@/shared/data/profile', () => ({ profileService: { save: mocks.save, ensure: vi.fn() } }));
vi.mock('@/features/spaces/services/spaces', () => ({ spacesService: {} }));
vi.mock('@/shared/data', () => ({ getRepositories: () => null }));

const newUser = { id: 'u1', email: 'ana@test.local', createdAt: null, providers: ['password'], emailVerified: false };
const data = { email: 'ana@test.local', password: 'secreto-123', first_name: 'Ana', last_name: 'Prueba' };

describe('alta con contraseña', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    mocks.signUpWithEmail.mockResolvedValue(newUser);
    mocks.sendVerification.mockResolvedValue(undefined);
  });

  it('pide la verificación del correo al crear la cuenta', async () => {
    const result = await useAuth().signUp(data);

    expect(result.success).toBe(true);
    expect(mocks.sendVerification).toHaveBeenCalledTimes(1);
  });

  it('si la verificación falla, la cuenta se crea igualmente', async () => {
    mocks.sendVerification.mockRejectedValue(new Error('sin red'));

    const result = await useAuth().signUp(data);

    expect(result.success).toBe(true);
    expect(useUserStore().user?.id).toBe('u1');
  });
});
