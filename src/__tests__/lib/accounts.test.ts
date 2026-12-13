import { describe, expect, it } from 'vitest';
import { balanceOf, initialFor, totalBalance } from '../../lib/accounts';
import type { Account } from '../../types/Account';
import type { Transaction } from '../../types/Transaction';

const main: Account = { id: 'main', name: 'Principal', kind: 'checking', initialCents: 100000, color: 0, main: true };
const savings: Account = { id: 'sav', name: 'Ahorro', kind: 'savings', initialCents: 50000, color: 1 };
const accounts = [main, savings];

const tx = (partial: Partial<Transaction>): Transaction => ({ id: Math.random().toString(), type: 'expense', description: 'x', categoryId: 'c', amountCents: 1000, date: '2026-12-01', ...partial });

describe('cuentas', () => {
  it('los movimientos sin cuenta cuentan en la principal', () => {
    const list = [tx({ type: 'income', amountCents: 20000 }), tx({ amountCents: 5000 })];
    expect(balanceOf(main, accounts, list)).toBe(115000);
    expect(balanceOf(savings, accounts, list)).toBe(50000);
  });

  it('un traspaso resta de una cuenta y suma en la otra sin cambiar el total', () => {
    const list = [
      tx({ amountCents: 30000, transferId: 't', accountId: 'main' }),
      tx({ type: 'income', amountCents: 30000, transferId: 't', accountId: 'sav' })
    ];
    expect(balanceOf(main, accounts, list)).toBe(70000);
    expect(balanceOf(savings, accounts, list)).toBe(80000);
    expect(totalBalance(accounts, list)).toBe(150000);
  });

  it('un gasto con tarjeta no sale de la cuenta hasta que se cobra', () => {
    expect(balanceOf(main, accounts, [tx({ cardId: 'visa', amountCents: 9000 })])).toBe(100000);
  });

  it('el saldo a una fecha ignora lo posterior', () => {
    const list = [tx({ amountCents: 1000, date: '2026-12-01' }), tx({ amountCents: 2000, date: '2026-12-20' })];
    expect(totalBalance(accounts, list, '2026-12-10')).toBe(149000);
  });

  it('las cuentas archivadas no suman en el total', () => {
    expect(totalBalance([main, { ...savings, archived: true }], [])).toBe(100000);
  });

  it('calcula el saldo inicial para que la cuenta tenga el importe indicado hoy', () => {
    const list = [tx({ type: 'income', amountCents: 20000 }), tx({ amountCents: 5000 })];
    const initial = initialFor(300000, main, accounts, list, '2026-12-13');
    expect(balanceOf({ ...main, initialCents: initial }, accounts, list, '2026-12-13')).toBe(300000);
  });
});
