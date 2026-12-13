import { describe, it, expect } from 'vitest';
import { balances, equalSplit, settlements, splitTotal } from '../../lib/split';
import type { SharedExpense } from '../../types/Space';

const expense = (paidBy: string, amountCents: number, split: Record<string, number>, status: SharedExpense['status'] = 'pending'): SharedExpense => ({
  id: `${paidBy}-${amountCents}`, description: 'x', amountCents, paidBy, date: '2026-12-01', split, status
});

describe('reparto de gastos', () => {
  it('reparte en partes iguales sin perder céntimos', () => {
    const split = equalSplit(1000, ['a', 'b', 'c']);
    expect(split).toEqual({ a: 334, b: 333, c: 333 });
    expect(splitTotal(split)).toBe(1000);
  });

  it('el que paga acumula a favor y los demás deben su parte', () => {
    const result = balances([expense('a', 3000, equalSplit(3000, ['a', 'b', 'c']))], ['a', 'b', 'c']);
    expect(result).toEqual({ a: 2000, b: -1000, c: -1000 });
  });

  it('ignora gastos ya pagados o liquidados', () => {
    const result = balances([expense('a', 3000, { a: 1500, b: 1500 }, 'paid'), expense('a', 1000, { a: 500, b: 500 }, 'settled')], ['a', 'b']);
    expect(result).toEqual({ a: 0, b: 0 });
  });

  it('propone pocos pagos que dejan todo a cero', () => {
    const transfers = settlements({ a: 3000, b: -1000, c: -2000 });
    expect(transfers).toEqual([{ from: 'c', to: 'a', cents: 2000 }, { from: 'b', to: 'a', cents: 1000 }]);
  });

  it('sin deudas no propone nada', () => {
    expect(settlements({ a: 0, b: 0 })).toEqual([]);
  });
});
