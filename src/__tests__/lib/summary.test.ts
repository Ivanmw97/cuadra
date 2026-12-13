import { describe, it, expect } from 'vitest';
import { balanceSeries, expensesByCategory, projectedBalance, projectedBalanceFromHistory, totals } from '../../lib/summary';
import { budgetStatus } from '../../lib/budgets';
import type { Transaction } from '../../types/Transaction';

const tx = (type: Transaction['type'], amountCents: number, date: string, categoryId = 'c1'): Transaction => ({
  id: `${type}-${date}-${amountCents}`, type, description: 'x', categoryId, amountCents, date
});

describe('resumen', () => {
  const list = [tx('income', 200000, '2026-12-01'), tx('expense', 50000, '2026-12-02'), tx('expense', 25000, '2026-12-03', 'c2')];

  it('calcula totales y tasa de ahorro', () => {
    expect(totals(list)).toEqual({ income: 200000, expense: 75000, balance: 125000, savingsRate: 63 });
  });

  it('la tasa de ahorro es 0 sin ingresos', () => {
    expect(totals([tx('expense', 100, '2026-12-01')]).savingsRate).toBe(0);
  });

  it('agrupa gastos por categoría de mayor a menor', () => {
    const rows = expensesByCategory(list, [{ id: 'c1', name: 'Comida', type: 'expense', color: 0 }]);
    expect(rows.map(r => [r.name, r.cents])).toEqual([['Comida', 50000], ['Sin categoría', 25000]]);
  });

  it('acumula el saldo día a día', () => {
    expect(balanceSeries(list, '2026-12', 4)).toEqual([200000, 150000, 125000, 125000]);
  });

  it('proyecta el gasto al ritmo del mes', () => {
    expect(projectedBalance(200000, 75000, 10, '2026-12')).toBe(200000 - Math.round((75000 / 10) * 31));
  });

  it('proyecta con lo que se gastó el mes anterior después de esos días', () => {
    const previous = [
      { id: 'a', type: 'expense' as const, description: 'Alquiler', categoryId: 'c', amountCents: 62000, date: '2026-11-02' },
      { id: 'b', type: 'expense' as const, description: 'Super', categoryId: 'c', amountCents: 9000, date: '2026-11-20' },
      { id: 'c', type: 'income' as const, description: 'Extra', categoryId: 'c', amountCents: 5000, date: '2026-11-25' }
    ];
    expect(projectedBalanceFromHistory(100000, previous, 13)).toBe(91000);
  });
});

describe('estado de presupuesto', () => {
  it('clasifica en rango, casi al límite y superado', () => {
    expect(budgetStatus(5000, 10000).tone).toBe('good');
    expect(budgetStatus(8000, 10000).tone).toBe('warn');
    expect(budgetStatus(10001, 10000).tone).toBe('bad');
    expect(budgetStatus(12000, 10000).remainingCents).toBe(-2000);
  });
});
