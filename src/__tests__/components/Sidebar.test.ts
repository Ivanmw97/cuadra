import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createRouter, createMemoryHistory } from 'vue-router';
import { createTestingPinia } from '@pinia/testing';
import Sidebar from '../../components/Sidebar.vue';
import SidebarItem from '../../components/SidebarItem.vue';

vi.mock('../../lib/firebase', () => ({ auth: {}, db: {} }));
vi.mock('../../services/profile', () => ({ profileService: { get: vi.fn().mockResolvedValue(null) } }));

const router = createRouter({
  history: createMemoryHistory(),
  routes: ['/dashboard', '/transactions', '/budgets', '/stats', '/spaces', '/settings'].map(path => ({ path, component: {} }))
});

function mountSidebar() {
  return mount(Sidebar, {
    props: { isOpen: false },
    global: { plugins: [router, createTestingPinia({ initialState: { user: { user: null, isGuestMode: true, isLoading: false } } })] }
  });
}

describe('Sidebar', () => {
  it('muestra la marca y las diez secciones', () => {
    const wrapper = mountSidebar();

    expect(wrapper.text()).toContain('Cuadra');
    const labels = wrapper.findAllComponents(SidebarItem).map(item => item.text());
    expect(labels).toEqual(['Resumen', 'Movimientos', 'Cuentas', 'Presupuestos', 'Estadísticas', 'Ahorros', 'Gastos fijos', 'Deudas', 'Espacios', 'Ajustes']);
  });

  it('marca como activa la sección actual', async () => {
    await router.push('/budgets');
    const wrapper = mountSidebar();

    const active = wrapper.findAllComponents(SidebarItem).filter(item => item.classes().includes('bg-accent-soft'));
    expect(active.map(item => item.text())).toEqual(['Presupuestos']);
  });

  it('muestra al invitado en la tarjeta de usuario', () => {
    const wrapper = mountSidebar();

    expect(wrapper.text()).toContain('Invitado');
    expect(wrapper.text()).toContain('Salir del modo invitado');
  });
});
