import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import DataSection from '../components/DataSection.vue';
import { createInMemoryRepositories } from '@/shared/testing/inMemoryRepositories';
import { useUserStore } from '@/shared/session/user';
import { registerDataReload } from '@/shared/composables/useDataReload';
import { useAccountStore } from '@/features/accounts';
import { useToast } from '@/shared/composables/useToast';

const mocks = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock('@/shared/data', () => ({ getRepositories: () => mocks.repos }));
vi.mock('@/features/spaces/services/spaces', () => ({ spacesService: {} }));
HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };

const backup = {
  version: 1,
  exportedAt: '2026-12-23T00:00:00Z',
  categories: [
    { id: 'c-out', name: 'Traspasos', type: 'expense', color: 4 },
    { id: 'c-in', name: 'Traspasos', type: 'income', color: 4 },
    { id: 'c-food', name: 'Comida', type: 'expense', color: 0 }
  ],
  accounts: [
    { id: 'a-main', name: 'Corriente', kind: 'checking', initialCents: 100000, color: 0, main: true, initialSet: true },
    { id: 'a-save', name: 'Ahorro', kind: 'savings', initialCents: 0, color: 2 }
  ],
  transactions: [
    { id: 't1', type: 'expense', description: 'Traspaso a Ahorro', categoryId: 'c-out', amountCents: 10000, date: '2026-12-10', accountId: 'a-main', transferId: 'x1' },
    { id: 't2', type: 'income', description: 'Traspaso desde Corriente', categoryId: 'c-in', amountCents: 10000, date: '2026-12-10', accountId: 'a-save', transferId: 'x1' },
    { id: 't3', type: 'expense', description: 'Cena con tarjeta', categoryId: 'c-food', amountCents: 2500, date: '2026-12-11', cardId: 'd1' }
  ],
  budgets: [],
  recurring: [{ id: 'r1', type: 'expense', description: 'Gimnasio', categoryId: 'c-food', amountCents: 3000, frequency: 'monthly', nextDate: '2027-01-01', active: true, accountId: 'a-main' }],
  goals: [],
  debts: [{ id: 'd1', name: 'Visa', kind: 'card', balanceCents: 0, limitCents: 100000, aprPercent: 0, minPaymentCents: 0, dueDay: 5 }],
  categoryRules: [{ id: 'k1', pattern: 'mercadona', categoryId: 'c-food' }]
};

async function restore(wrapper: ReturnType<typeof mount>, data: unknown) {
  const input = wrapper.find('input[accept="application/json,.json"]');
  const file = new File([JSON.stringify(data)], 'copia.json', { type: 'application/json' });
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
  await input.trigger('change');
  await flushPromises();
}

describe('restaurar la copia de seguridad', () => {
  let repos: ReturnType<typeof createInMemoryRepositories>;
  let wrapper: ReturnType<typeof mount>;

  beforeEach(() => {
    const pinia = createPinia();
    setActivePinia(pinia);
    repos = createInMemoryRepositories();
    mocks.repos = repos;
    useUserStore().isGuestMode = true;
    registerDataReload(async () => {
      await useAccountStore().load();
    });
    wrapper = mount(DataSection, { attachTo: document.body, global: { plugins: [pinia], stubs: { ImportStatement: true } } });
  });

  afterEach(() => {
    wrapper.unmount();
    document.body.innerHTML = '';
  });

  it('conserva cuentas, vínculos de traspaso, tarjeta, gastos fijos y reglas', async () => {
    await restore(wrapper, backup);

    const transactions = await repos.transactions.list();
    const out = transactions.find(t => t.description === 'Traspaso a Ahorro');
    const into = transactions.find(t => t.description === 'Traspaso desde Corriente');
    expect(out?.transferId).toBe('x1');
    expect(into?.transferId).toBe('x1');
    expect(out?.accountId).not.toBe(into?.accountId);
    expect(transactions.find(t => t.description === 'Cena con tarjeta')?.cardId).toBe('d1');
    expect(await repos.accounts.list()).toHaveLength(2);
    expect(await repos.recurring.list()).toHaveLength(1);
    expect(await repos.categoryRules.list()).toHaveLength(1);
    expect(await repos.debts.list()).toHaveLength(1);
  });

  it('restaurar dos veces la misma copia no duplica nada', async () => {
    await restore(wrapper, backup);
    const once = {
      transactions: (await repos.transactions.list()).length,
      categories: (await repos.categories.list()).length,
      accounts: (await repos.accounts.list()).length,
      recurring: (await repos.recurring.list()).length,
      debts: (await repos.debts.list()).length
    };

    await restore(wrapper, backup);

    expect((await repos.transactions.list()).length).toBe(once.transactions);
    expect((await repos.categories.list()).length).toBe(once.categories);
    expect((await repos.accounts.list()).length).toBe(once.accounts);
    expect((await repos.recurring.list()).length).toBe(once.recurring);
    expect((await repos.debts.list()).length).toBe(once.debts);
  });

  it('sigue leyendo copias antiguas, sin cuentas ni reglas', async () => {
    const old: Record<string, unknown> = { ...backup, transactions: backup.transactions.map(t => Object.fromEntries(Object.entries(t).filter(([key]) => key !== 'accountId'))) };
    delete old.accounts;
    delete old.categoryRules;
    await restore(wrapper, old);

    expect(await repos.transactions.list()).toHaveLength(3);
    // Solo queda la cuenta principal que se crea al cargar los datos.
    expect(await repos.accounts.list()).toHaveLength(1);
  });

  it('avisa cuando los movimientos venían de espacios que la cuenta no tiene', async () => {
    useToast().toasts.splice(0);
    const withSpace = {
      ...backup,
      transactions: [{ id: 'g', type: 'expense', description: 'Súper', categoryId: 'c-food', amountCents: 3000, date: '2026-12-01', spaceId: 'perdido', spaceExpenseId: 'e1' }]
    };

    await restore(wrapper, withSpace);

    const messages = useToast().toasts.map(t => t.message);
    expect(messages).toContain('Importados 1 movimientos');
    expect(messages).toContain('1 movimiento venía de un espacio que esta cuenta no tiene. Los gastos ahora son personales; los reembolsos solo se pueden borrar.');
    expect((await repos.transactions.list())[0].spaceId).toBeUndefined();
  });
});
