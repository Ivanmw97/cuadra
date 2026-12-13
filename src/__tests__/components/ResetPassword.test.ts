import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createRouter, createMemoryHistory } from 'vue-router';
import ResetPassword from '../../views/ResetPassword.vue';

const auth = vi.hoisted(() => ({
  verifyResetCode: vi.fn(),
  confirmPasswordReset: vi.fn()
}));

vi.mock('../../services/auth', () => ({ authService: auth }));

async function mountAt(url: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/reset-password', component: ResetPassword },
      { path: '/auth', component: {} }
    ]
  });
  await router.push(url);
  await router.isReady();
  const wrapper = mount(ResetPassword, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

describe('ResetPassword', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.verifyResetCode.mockResolvedValue('user@example.com');
    auth.confirmPasswordReset.mockResolvedValue(undefined);
  });

  it('muestra enlace no válido cuando no hay código', async () => {
    const wrapper = await mountAt('/reset-password');

    expect(wrapper.text()).toContain('Enlace no válido');
    expect(auth.verifyResetCode).not.toHaveBeenCalled();
  });

  it('muestra enlace no válido cuando el código se rechaza', async () => {
    auth.verifyResetCode.mockRejectedValue(new Error('expired'));

    const wrapper = await mountAt('/reset-password?oobCode=bad');

    expect(wrapper.text()).toContain('Enlace no válido');
  });

  it('confirma la contraseña nueva con el código del enlace', async () => {
    const wrapper = await mountAt('/reset-password?mode=resetPassword&oobCode=abc');

    const inputs = wrapper.findAll('input');
    await inputs[0].setValue('Secret123');
    await inputs[1].setValue('Secret123');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(auth.confirmPasswordReset).toHaveBeenCalledWith('abc', 'Secret123');
    expect(wrapper.text()).toContain('Contraseña cambiada');
  });

  it('no envía si las contraseñas no coinciden', async () => {
    const wrapper = await mountAt('/reset-password?oobCode=abc');

    const inputs = wrapper.findAll('input');
    await inputs[0].setValue('Secret123');
    await inputs[1].setValue('Other1234');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(auth.confirmPasswordReset).not.toHaveBeenCalled();
  });
});
