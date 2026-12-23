import { describe, it, expect } from 'vitest';
import { buildBackup, parseBackup } from '@/shared/lib/backup';
import { restoreBackup } from '../lib/restore';
import { createInMemoryRepositories } from '@/shared/testing/inMemoryRepositories';

describe('copia de seguridad', () => {
  it('ida y vuelta: lo exportado se restaura igual en otra cuenta', () => {
    const text = buildBackup({ categories: [], transactions: [], budgets: [], recurring: [], goals: [], debts: [], accounts: [{ id: 'a', name: 'X', kind: 'cash', initialCents: 0, color: 0 }], categoryRules: [] });

    expect(parseBackup(text).accounts).toHaveLength(1);
    expect(parseBackup(text).version).toBe(2);
  });

  it('da el mismo id a una entrada sin id cada vez que se lee', () => {
    const text = JSON.stringify({ version: 1, categories: [{ name: 'Comida', type: 'expense', color: 0 }], transactions: [] });

    expect(parseBackup(text).categories[0].id).toBe(parseBackup(text).categories[0].id);
  });

  it('rechaza archivos que no son una copia', () => {
    expect(() => parseBackup('{"version":9}')).toThrow();
    expect(() => parseBackup('no es json')).toThrow();
  });

  it('la cuenta principal de la copia ocupa el lugar de la recién creada y hereda su saldo', async () => {
    const repos = createInMemoryRepositories();
    await repos.accounts.set('main-account', { name: 'Cuenta principal', kind: 'checking', initialCents: 0, color: 0, main: true, initialSet: false });
    const backup = parseBackup(JSON.stringify({
      version: 2,
      categories: [{ id: 'c', name: 'Comida', type: 'expense', color: 0 }],
      accounts: [{ id: 'old-main', name: 'Corriente', kind: 'checking', initialCents: 50000, color: 1, main: true, initialSet: true }],
      transactions: [{ id: 't', type: 'expense', description: 'Pan', categoryId: 'c', amountCents: 100, date: '2026-12-01', accountId: 'old-main' }]
    }));

    await restoreBackup(backup, repos);

    const accounts = await repos.accounts.list();
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({ id: 'main-account', initialCents: 50000, initialSet: true, name: 'Corriente' });
    expect((await repos.transactions.list())[0].accountId).toBe('main-account');
  });

  it('reutiliza una categoría que ya existe con el mismo nombre y tipo', async () => {
    const repos = createInMemoryRepositories();
    const existing = await repos.categories.add({ name: 'comida', type: 'expense', color: 3 });
    const backup = parseBackup(JSON.stringify({
      version: 2,
      categories: [{ id: 'c', name: 'Comida', type: 'expense', color: 0 }],
      transactions: [{ id: 't', type: 'expense', description: 'Pan', categoryId: 'c', amountCents: 100, date: '2026-12-01' }]
    }));

    await restoreBackup(backup, repos);

    expect(await repos.categories.list()).toHaveLength(1);
    expect((await repos.transactions.list())[0].categoryId).toBe(existing.id);
  });

  it('descarta movimientos inválidos y lo cuenta', async () => {
    const repos = createInMemoryRepositories();
    const backup = parseBackup(JSON.stringify({
      version: 2,
      categories: [{ id: 'c', name: 'Comida', type: 'expense', color: 0 }],
      transactions: [{ id: 't', type: 'expense', description: 'Raro', categoryId: 'c', amountCents: 'mucho', date: 'ayer' }]
    }));

    const summary = await restoreBackup(backup, repos);

    expect(summary.skipped).toBe(1);
    expect(await repos.transactions.list()).toHaveLength(0);
  });

  it('un presupuesto de una categoría que ya tiene límite no se duplica', async () => {
    const repos = createInMemoryRepositories();
    const food = await repos.categories.add({ name: 'Comida', type: 'expense', color: 0 });
    await repos.budgets.add({ categoryId: food.id, limitCents: 20000 });
    const backup = parseBackup(JSON.stringify({
      version: 2,
      categories: [{ id: 'c', name: 'Comida', type: 'expense', color: 0 }, { id: 'c2', name: 'Ocio', type: 'expense', color: 1 }],
      budgets: [{ id: 'b1', categoryId: 'c', limitCents: 99900 }, { id: 'b2', categoryId: 'c2', limitCents: 5000 }, { id: 'b3', categoryId: 'fantasma', limitCents: 1 }],
      transactions: []
    }));

    const summary = await restoreBackup(backup, repos);

    const budgets = await repos.budgets.list();
    expect(budgets).toHaveLength(2);
    expect(budgets.find(b => b.categoryId === food.id)?.limitCents).toBe(20000);
    expect(summary.skipped).toBe(1);
  });

  it('una regla con el mismo texto no se repite y la nueva apunta a la categoría reutilizada', async () => {
    const repos = createInMemoryRepositories();
    const food = await repos.categories.add({ name: 'Comida', type: 'expense', color: 0 });
    await repos.categoryRules.add({ pattern: 'mercadona', categoryId: food.id });
    const backup = parseBackup(JSON.stringify({
      version: 2,
      categories: [{ id: 'c', name: 'Comida', type: 'expense', color: 0 }],
      categoryRules: [{ id: 'k1', pattern: 'mercadona', categoryId: 'c' }, { id: 'k2', pattern: 'lidl', categoryId: 'c' }],
      transactions: []
    }));

    await restoreBackup(backup, repos);

    const rules = await repos.categoryRules.list();
    expect(rules.map(r => r.pattern).sort()).toEqual(['lidl', 'mercadona']);
    expect(rules.every(r => r.categoryId === food.id)).toBe(true);
  });

  it('las cuentas que no son la principal se añaden y sus enlaces se conservan en deudas y fijos', async () => {
    const repos = createInMemoryRepositories();
    await repos.accounts.set('main-account', { name: 'Cuenta principal', kind: 'checking', initialCents: 100, color: 0, main: true, initialSet: true });
    const backup = parseBackup(JSON.stringify({
      version: 2,
      categories: [{ id: 'c', name: 'Comida', type: 'expense', color: 0 }],
      accounts: [
        { id: 'old-main', name: 'Corriente', kind: 'checking', initialCents: 5, color: 0, main: true, initialSet: true },
        { id: 'save', name: 'Ahorro', kind: 'savings', initialCents: 0, color: 2 }
      ],
      debts: [{ id: 'd1', name: 'Préstamo', kind: 'loan', balanceCents: 1, limitCents: 0, aprPercent: 0, minPaymentCents: 1, dueDay: 1, accountId: 'old-main' }],
      recurring: [{ id: 'r1', type: 'expense', description: 'Gym', categoryId: 'c', amountCents: 3000, frequency: 'monthly', nextDate: '2027-01-01', active: true, accountId: 'save' }],
      transactions: []
    }));

    const summary = await restoreBackup(backup, repos);

    const accounts = await repos.accounts.list();
    expect(accounts.map(a => a.id).sort()).toEqual(['main-account', 'save']);
    expect(accounts.find(a => a.id === 'main-account')?.initialCents).toBe(100);
    expect((await repos.debts.list())[0].accountId).toBe('main-account');
    expect((await repos.recurring.list())[0].accountId).toBe('save');
    expect(summary.existing).toBeGreaterThan(0);
  });

  it('repetir la restauración cuenta todo como ya existente y no añade nada', async () => {
    const repos = createInMemoryRepositories();
    const backup = parseBackup(JSON.stringify({
      version: 2,
      categories: [{ id: 'c', name: 'Comida', type: 'expense', color: 0 }],
      goals: [{ id: 'g1', name: 'Viaje', targetCents: 1000, savedCents: 0, color: 1 }],
      transactions: [{ id: 't', type: 'expense', description: 'Pan', categoryId: 'c', amountCents: 100, date: '2026-12-01' }]
    }));

    const first = await restoreBackup(backup, repos);
    const second = await restoreBackup(backup, repos);

    expect(first.added).toBeGreaterThan(0);
    expect(second.added).toBe(0);
    expect(second.transactions).toBe(0);
    expect(await repos.goals.list()).toHaveLength(1);
    expect(await repos.transactions.list()).toHaveLength(1);
  });

  it('exportar y restaurar en una cuenta vacía conserva los vínculos de un traspaso', async () => {
    const source = createInMemoryRepositories();
    const out = await source.categories.add({ name: 'Traspasos', type: 'expense', color: 4 });
    const into = await source.categories.add({ name: 'Traspasos', type: 'income', color: 4 });
    const a = await source.accounts.add({ name: 'A', kind: 'checking', initialCents: 0, color: 0 });
    const b = await source.accounts.add({ name: 'B', kind: 'savings', initialCents: 0, color: 1 });
    await source.transactions.add({ type: 'expense', description: 'a→b', categoryId: out.id, amountCents: 100, date: '2026-12-01', accountId: a.id, transferId: 'x' });
    await source.transactions.add({ type: 'income', description: 'b←a', categoryId: into.id, amountCents: 100, date: '2026-12-01', accountId: b.id, transferId: 'x' });
    const text = buildBackup({
      categories: await source.categories.list(), transactions: await source.transactions.list(), budgets: [], recurring: [],
      goals: [], debts: [], accounts: await source.accounts.list(), categoryRules: []
    });
    const target = createInMemoryRepositories();

    await restoreBackup(parseBackup(text), target);

    const transactions = await target.transactions.list();
    expect(transactions.map(t => t.transferId)).toEqual(['x', 'x']);
    expect(new Set(transactions.map(t => t.accountId))).toEqual(new Set([a.id, b.id]));
  });

  describe('movimientos enlazados a espacios', () => {
    const backup = () => parseBackup(JSON.stringify({
      version: 2,
      categories: [{ id: 'c', name: 'Casa', type: 'expense', color: 0 }, { id: 'ci', name: 'Pagos', type: 'income', color: 1 }],
      transactions: [
        { id: 'gasto', type: 'expense', description: 'Súper', categoryId: 'c', amountCents: 3000, date: '2026-12-01', spaceId: 'perdido', spaceExpenseId: 'e1' },
        { id: 'reembolso', type: 'income', description: 'Pago de Bea', categoryId: 'ci', amountCents: 1500, date: '2026-12-02', spaceId: 'perdido', spaceExpenseId: 'e2' },
        { id: 'propio', type: 'expense', description: 'Luz', categoryId: 'c', amountCents: 2000, date: '2026-12-03', spaceId: 'mio', spaceExpenseId: 'e3' }
      ]
    }));

    it('si la cuenta no tiene el espacio, el gasto pasa a ser personal y el reembolso conserva el enlace', async () => {
      const repos = createInMemoryRepositories();

      const summary = await restoreBackup(backup(), repos, { spaceIds: new Set(['mio']) });

      const byId = Object.fromEntries((await repos.transactions.list()).map(t => [t.id, t]));
      expect(byId.gasto.spaceId).toBeUndefined();
      expect(byId.gasto.spaceExpenseId).toBeUndefined();
      expect(byId.reembolso).toMatchObject({ spaceId: 'perdido', spaceExpenseId: 'e2' });
      expect(byId.propio).toMatchObject({ spaceId: 'mio', spaceExpenseId: 'e3' });
      expect(summary).toMatchObject({ detachedExpenses: 1, orphanReimbursements: 1 });
    });

    it('si la cuenta ya tiene el espacio no se toca ningún enlace', async () => {
      const repos = createInMemoryRepositories();

      const summary = await restoreBackup(backup(), repos, { spaceIds: new Set(['mio', 'perdido']) });

      expect((await repos.transactions.list()).every(t => t.spaceId)).toBe(true);
      expect(summary).toMatchObject({ detachedExpenses: 0, orphanReimbursements: 0 });
    });

    it('sin saber qué espacios hay, tampoco se toca nada', async () => {
      const repos = createInMemoryRepositories();

      await restoreBackup(backup(), repos);

      expect((await repos.transactions.list()).every(t => t.spaceId)).toBe(true);
    });
  });
});
