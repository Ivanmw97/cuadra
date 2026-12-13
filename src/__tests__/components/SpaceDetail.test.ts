import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import SpaceDetail from '../../views/SpaceDetail.vue';
import { useSpaceStore } from '../../store/spaces';
import type { Space } from '../../types/Space';

vi.mock('../../services/spaces', () => ({ spacesService: {} }));
vi.mock('../../lib/firebase', () => ({ db: {}, auth: {} }));

async function mountSpace(kind: Space['kind']) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const spaces = useSpaceStore();
  spaces.spaces = [{ id: 's1', name: 'Piso', ownerId: 'a', memberIds: ['a', 'b'], members: { a: { name: 'Ana', email: 'a@x.es' }, b: { name: 'Bea', email: 'b@x.es' } }, invitedEmails: [], kind }];
  const month = new Date().toISOString().slice(0, 7);
  spaces.expenses = { s1: [{ id: 'e1', description: 'Alquiler', amountCents: 80000, paidBy: 'a', date: `${month}-02`, split: { a: 40000, b: 40000 }, status: 'pending' }] };
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/spaces/:id', component: SpaceDetail }, { path: '/spaces', component: {} }] });
  await router.push('/spaces/s1');
  await router.isReady();
  const wrapper = mount(SpaceDetail, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return wrapper;
}

describe('SpaceDetail', () => {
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
});
