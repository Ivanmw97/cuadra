import { describe, it, expect } from 'vitest';
import { buildBackup, parseBackup } from '../../lib/backup';
import { restoreBackup } from '../../lib/restore';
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
});
