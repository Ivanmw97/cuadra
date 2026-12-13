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

  it('shows an error when the link has no code', async () => {
    const wrapper = await mountAt('/reset-password');

    expect(wrapper.text()).toContain('Invalid or expired password reset link');
    expect(auth.verifyResetCode).not.toHaveBeenCalled();
  });

  it('shows an error when the code is rejected', async () => {
    auth.verifyResetCode.mockRejectedValue(new Error('expired'));

    const wrapper = await mountAt('/reset-password?oobCode=bad');

    expect(wrapper.text()).toContain('Invalid or expired password reset link');
  });

  it('confirms the new password with the code from the link', async () => {
    const wrapper = await mountAt('/reset-password?mode=resetPassword&oobCode=abc');

    await wrapper.find('#password').setValue('Secret123');
    await wrapper.find('#confirmPassword').setValue('Secret123');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(auth.confirmPasswordReset).toHaveBeenCalledWith('abc', 'Secret123');
    expect(wrapper.text()).toContain('Password updated');
  });
});
