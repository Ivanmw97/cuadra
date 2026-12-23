import { describe, it, expect } from 'vitest';
import { budgetStatus } from '../lib/budgets';

describe('estado de presupuesto', () => {
  it('clasifica en rango, casi al límite y superado', () => {
    expect(budgetStatus(5000, 10000).tone).toBe('good');
    expect(budgetStatus(8000, 10000).tone).toBe('warn');
    expect(budgetStatus(10001, 10000).tone).toBe('bad');
    expect(budgetStatus(12000, 10000).remainingCents).toBe(-2000);
  });
});
