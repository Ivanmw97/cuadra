import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import Auth from '../views/Auth.vue';

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  signInWithGoogle: vi.fn(),
  download: vi.fn()
}));

vi.mock('../composables/useAuth', () => ({
  useAuth: () => ({ signIn: mocks.signIn, signInWithGoogle: mocks.signInWithGoogle, signUp: vi.fn(), signInWithEmailLink: vi.fn(), setGuestMode: vi.fn() })
}));
vi.mock('../services/auth', () => ({ authService: { isEmailLink: () => false, savedEmailLinkAddress: () => '', sendEmailLink: vi.fn(), sendPasswordReset: vi.fn() } }));
vi.mock('@/features/transactions', () => ({ download: mocks.download }));
HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };

async function mountAuth() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/auth', component: Auth }, { path: '/dashboard', component: {} }] });
  await router.push('/auth');
  await router.isReady();
  const wrapper = mount(Auth, { attachTo: document.body, global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router };
}

async function submitSignIn(wrapper: Awaited<ReturnType<typeof mountAuth>>['wrapper']) {
  await wrapper.find('input[type="email"]').setValue('ana@test.local');
  await wrapper.find('input[autocomplete="current-password"]').setValue('secreto-123');
  await wrapper.find('form').trigger('submit');
  await flushPromises();
}

const dialogText = () => document.body.querySelector('dialog[open]')?.textContent ?? '';
const clickDialog = async (label: string) => {
  const button = [...document.body.querySelectorAll('dialog[open] button')].find(b => b.textContent?.includes(label)) as HTMLButtonElement;
  button.click();
  await flushPromises();
};

describe('entrar con datos de invitado en este navegador', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mocks.signIn.mockResolvedValue({ success: true });
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('sin datos de invitado entra directamente', async () => {
    const { wrapper } = await mountAuth();

    await submitSignIn(wrapper);

    expect(mocks.signIn).toHaveBeenCalledTimes(1);
    expect(dialogText()).toBe('');
  });

  it('con datos avisa antes de entrar y no entra hasta que se decide', async () => {
    localStorage.setItem('guest_transactions', JSON.stringify([{ id: 't', description: 'Pan' }]));
    const { wrapper } = await mountAuth();

    await submitSignIn(wrapper);

    expect(mocks.signIn).not.toHaveBeenCalled();
    expect(dialogText()).toContain('se borran de este navegador');
  });

  it('cancelar deja todo como estaba, sin entrar y sin tocar los datos', async () => {
    localStorage.setItem('guest_transactions', JSON.stringify([{ id: 't' }]));
    const { wrapper } = await mountAuth();
    await submitSignIn(wrapper);

    await clickDialog('Cancelar');

    expect(mocks.signIn).not.toHaveBeenCalled();
    expect(mocks.download).not.toHaveBeenCalled();
    expect(localStorage.getItem('guest_transactions')).not.toBeNull();
  });

  it('continuar sin copia entra sin descargar nada', async () => {
    localStorage.setItem('guest_transactions', JSON.stringify([{ id: 't' }]));
    const { wrapper } = await mountAuth();
    await submitSignIn(wrapper);

    await clickDialog('Continuar sin copia');

    expect(mocks.download).not.toHaveBeenCalled();
    expect(mocks.signIn).toHaveBeenCalledTimes(1);
  });

  it('descargar la copia la baja con los datos de invitado y después entra', async () => {
    localStorage.setItem('guest_transactions', JSON.stringify([{ id: 't', type: 'expense', description: 'Pan', categoryId: 'c', amountCents: 100, date: '2026-12-01' }]));
    const { wrapper } = await mountAuth();
    await submitSignIn(wrapper);

    await clickDialog('Descargar copia y continuar');

    expect(mocks.download).toHaveBeenCalledTimes(1);
    const [filename, content, mime] = mocks.download.mock.calls[0];
    expect(filename).toMatch(/^cuadra-invitado-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(content).transactions).toHaveLength(1);
    expect(mime).toBe('application/json');
    expect(mocks.signIn).toHaveBeenCalledTimes(1);
  });

  it('entrar con Google también avisa antes', async () => {
    localStorage.setItem('guest_goals', JSON.stringify([{ id: 'g' }]));
    mocks.signInWithGoogle.mockResolvedValue({ success: true });
    const { wrapper } = await mountAuth();

    await wrapper.findAll('button').find(b => b.text().includes('Google'))?.trigger('click');
    await flushPromises();

    expect(mocks.signInWithGoogle).not.toHaveBeenCalled();
    await clickDialog('Continuar sin copia');
    expect(mocks.signInWithGoogle).toHaveBeenCalledTimes(1);
  });
});
