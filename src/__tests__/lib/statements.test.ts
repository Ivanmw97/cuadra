import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chargeDate, statementFor, statementsFor } from '../../lib/statements';
import { dueContributions, goalReachedMonth } from '../../lib/goals';
import { balanceSeries, expensesByCategory, totals } from '../../lib/summary';
import type { Debt } from '../../types/Debt';
import type { Goal } from '../../types/Goal';
import type { Transaction } from '../../types/Transaction';

const card: Debt = { id: 'visa', name: 'Visa', kind: 'card', balanceCents: 340000, limitCents: 600000, aprPercent: 0, minPaymentCents: 30000, dueDay: 5, closedThrough: '2026-11' };

const spend = (amountCents: number, date: string, extra: Partial<Transaction> = {}): Transaction => ({
  id: `${date}-${amountCents}`, type: 'expense', description: 'x', categoryId: 'c1', amountCents, date, ...extra
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 13, 12));
});
afterEach(() => vi.useRealTimers());

describe('tarjeta de crédito', () => {
  it('cobra el mes siguiente y una deuda normal, en el propio mes', () => {
    expect(chargeDate(card, '2026-12')).toBe('2027-01-05');
    expect(chargeDate({ ...card, kind: 'loan' }, '2026-12')).toBe('2026-12-05');
  });

  it('suma el pago fijo y lo gastado sin financiar', () => {
    const s = statementFor(card, '2026-12', 160000, '2026-12-13');
    expect(s.toPay).toBe(190000);
    expect(s.balanceAfter).toBe(310000);
  });

  it('lo financiado no se cobra y sube la deuda', () => {
    const s = statementFor({ ...card, financed: { '2026-12': 80000 } }, '2026-12', 160000, '2026-12-13');
    expect(s.toPay).toBe(110000);
    expect(s.balanceAfter).toBe(390000);
  });

  it('no deja financiar más de lo gastado ni cobra más de lo que se debe', () => {
    expect(statementFor({ ...card, financed: { '2026-12': 999999 } }, '2026-12', 1000, '2026-12-13').financed).toBe(1000);
    expect(statementFor({ ...card, balanceCents: 10000 }, '2026-12', 0, '2026-12-13').fixed).toBe(10000);
  });

  it('aplica los intereses de la deuda financiada', () => {
    const s = statementFor({ ...card, balanceCents: 120000, aprPercent: 12 }, '2026-12', 0, '2026-12-13');
    expect(s.interest).toBe(1200);
    expect(s.balanceAfter).toBe(120000 + 1200 - 30000);
  });

  it('encadena los meses: la deuda de uno es el inicio del siguiente y vence por fecha', () => {
    const list = statementsFor(card, [spend(50000, '2026-12-02', { cardId: 'visa' })], '2026-12-13');
    expect(list.map(s => [s.month, s.due])).toEqual([['2026-12', false]]);

    const older = statementsFor({ ...card, closedThrough: '2026-10' }, [], '2026-12-13');
    expect(older.map(s => [s.month, s.due])).toEqual([['2026-11', true], ['2026-12', false]]);
    expect(older[1].balanceAfter).toBe(340000 - 30000 - 30000);
  });
});

describe('resumen con tarjeta', () => {
  const list = [
    { ...spend(50000, '2026-12-02', { cardId: 'visa' }) },
    spend(20000, '2026-12-03'),
    spend(30000, '2026-12-05', { debtId: 'visa', statementOf: 'visa', categoryId: 'deudas' })
  ];

  it('el gasto con tarjeta cuenta al comprar y el cargo no es un gasto nuevo', () => {
    expect(totals(list).expense).toBe(70000);
  });

  it('el saldo solo baja con el dinero que sale de la cuenta', () => {
    expect(totals(list).balance).toBe(-50000);
    expect(balanceSeries(list, '2026-12', 5)).toEqual([0, 0, -20000, -20000, -50000]);
  });

  it('las categorías no cuentan el cargo mensual', () => {
    expect(expensesByCategory(list, []).map(r => r.categoryId)).toEqual(['c1']);
  });
});

describe('ahorro con aportación fija', () => {
  const goal: Goal = { id: 'g', name: 'Viaje', targetCents: 100000, savedCents: 80000, color: 0, monthlyCents: 30000, contribDay: 10, closedThrough: '2026-10' };

  it('aplica los meses que tocaban sin pasarse del objetivo', () => {
    const { list, closedThrough } = dueContributions(goal, '2026-12-13', '2026-12');
    expect(list.map(c => [c.month, c.cents])).toEqual([['2026-11', 20000]]);
    expect(closedThrough).toBe('2026-12');
  });

  it('espera al día de aportación', () => {
    expect(dueContributions({ ...goal, savedCents: 0, closedThrough: '2026-11' }, '2026-12-09', '2026-12').closedThrough).toBeNull();
  });

  it('calcula el mes en que se consigue', () => {
    expect(goalReachedMonth({ ...goal, savedCents: 40000 }, '2026-12')).toBe('2027-02');
  });
});
