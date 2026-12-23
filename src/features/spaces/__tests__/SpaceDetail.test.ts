import { describe, it, expect, vi, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import SpaceDetail from '../views/SpaceDetail.vue';
import { useSpaceStore } from '../store/spaces';
import { useToast } from '@/shared/composables/useToast';
import { useUserStore } from '@/shared/session/user';
import type { Space } from '../types/Space';

vi.mock('../services/spaces', () => ({ spacesService: {} }));
// jsdom no implementa <dialog>.
HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };

vi.mock('@/shared/data/firebase', () => ({ db: {}, auth: {} }));

async function mountSpace(kind: Space['kind'], userId = 'a') {
  const pinia = createPinia();
  setActivePinia(pinia);
  const spaces = useSpaceStore();
  useUserStore().user = { id: userId, email: `${userId}@x.es` } as never;
  spaces.spaces = [{ id: 's1', name: 'Piso', ownerId: 'a', memberIds: ['a', 'b'], members: { a: { name: 'Ana', email: 'a@x.es' }, b: { name: 'Bea', email: 'b@x.es' } }, invitedEmails: [], kind }];
  const month = new Date().toISOString().slice(0, 7);
  spaces.expenses = { s1: [{ id: 'e1', description: 'Alquiler', amountCents: 80000, paidBy: 'a', date: `${month}-02`, split: { a: 40000, b: 40000 }, status: 'pending' }] };
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/spaces/:id', component: SpaceDetail }, { path: '/spaces', component: {} }] });
  await router.push('/spaces/s1');
  await router.isReady();
  const wrapper = mount(SpaceDetail, { attachTo: document.body, global: { plugins: [pinia, router] } });
  await flushPromises();
  return wrapper;
}

describe('SpaceDetail', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('en un espacio mensual muestra el mes con lo puesto y quién debe a quién', async () => {
    const text = (await mountSpace('ongoing')).text();
    expect(text).toContain('Año completo');
    expect(text).toContain('Ha puesto');
    expect(text).toContain('800,00');
    expect(text).not.toContain('Cómo va el reparto');
  });

  it('en la vista de año lista los meses', async () => {
    const wrapper = await mountSpace('ongoing');
    await wrapper.findAll('button').find(b => b.text() === 'Año completo')!.trigger('click');
    const text = wrapper.text();
    expect(text).toContain(`Año ${new Date().getFullYear()}`);
    expect(text).toContain('Bea debe 400,00');
  });

  it('en un viaje o evento muestra el tablero por estado', async () => {
    const text = (await mountSpace('project')).text();
    expect(text).toContain('Por pagar');
    expect(text).toContain('Cómo va el reparto');
  });

  it('el creador puede eliminar el espacio y salir; un miembro solo salir', async () => {
    const owner = await mountSpace('ongoing', 'a');
    await owner.findAll('button').find(b => b.text() === 'Invitar')!.trigger('click');
    await flushPromises();
    expect(document.body.textContent).toContain('Eliminar espacio');
    expect(document.body.textContent).toContain('Salir del espacio');
    owner.unmount();

    const member = await mountSpace('ongoing', 'b');
    await member.findAll('button').find(b => b.text() === 'Invitar')!.trigger('click');
    await flushPromises();
    expect(document.body.textContent).not.toContain('Eliminar espacio');
    expect(document.body.textContent).toContain('Salir del espacio');
  });

  it('tras invitar avisa de que la invitación solo se guarda: no se envía ningún correo', async () => {
    const owner = await mountSpace('ongoing', 'a');
    useToast().toasts.splice(0);
    vi.spyOn(useSpaceStore(), 'invite').mockResolvedValue(true);
    await owner.findAll('button').find(b => b.text() === 'Invitar')!.trigger('click');
    await flushPromises();

    const input = document.body.querySelector('dialog[open] input[type="email"]') as HTMLInputElement;
    input.value = 'carla@x.es';
    input.dispatchEvent(new Event('input'));
    (document.body.querySelector('dialog[open] form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await flushPromises();

    expect(useToast().toasts.map(t => t.message)).toEqual(['Invitación guardada. No se envía ningún correo: avísale tú.']);
  });
});
