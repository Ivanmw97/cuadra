import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cardSpent, chargeDate, planPayment, planRemaining, plansBalance, statementFor, statementsFor } from '../../lib/statements';
import { dueContributions, goalReachedMonth } from '../../lib/goals';
import { balanceSeries, expensesByCategory, totals } from '@/shared/lib/summary';
import type { Debt } from '@/shared/types/Debt';
import type { Goal } from '@/shared/types/Goal';
import type { Transaction } from '@/shared/types/Transaction';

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

  it('no cobra más de lo que se debe', () => {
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

describe('financiaciones de tarjeta', () => {
  const plan = { id: 'p', name: 'Noviembre', totalCents: 160000, months: 3, startMonth: '2026-12' };
  const withPlans: Debt = { ...card, balanceCents: 160000, minPaymentCents: 0, plans: [plan], closedThrough: '2026-11' };

  it('reparte en cuotas iguales y la última absorbe el sobrante', () => {
    expect(planPayment(plan, '2026-12')).toBe(53333);
    expect(planPayment(plan, '2027-02')).toBe(160000 - 53333 * 2);
    expect(planPayment(plan, '2027-03')).toBe(0);
    expect(planPayment(plan, '2026-11')).toBe(0);
  });

  it('lo que queda baja con cada pago y vale 0 antes de existir el plan', () => {
    expect(planRemaining(plan, '2026-11')).toBe(160000);
    expect(planRemaining(plan, '2026-12')).toBe(160000 - 53333);
    expect(planRemaining(plan, '2027-02')).toBe(0);
    expect(planRemaining({ ...plan, source: '2026-12' }, '2026-11')).toBe(0);
  });

  it('un plan de 4.000 € a 1 pago y otro de 1.600 € a 3 suman sus cuotas en el cargo', () => {
    const debt: Debt = { ...withPlans, plans: [plan, { id: 'q', name: 'Sofá', totalCents: 400000, months: 1, startMonth: '2026-12' }] };
    const s = statementFor(debt, '2026-12', 0, '2026-12-13');
    expect(s.fixed).toBe(53333 + 400000);
    expect(s.balanceAfter).toBe(plansBalance(debt.plans!, '2026-12'));
  });

  it('lo financiado del mes no se cobra y pasa a la deuda en cuotas desde el mes siguiente', () => {
    const financed = { ...plan, id: 'f', totalCents: 100000, months: 2, startMonth: '2027-01', source: '2026-12' };
    const debt: Debt = { ...withPlans, plans: [financed] };
    const s = statementFor(debt, '2026-12', 160000, '2026-12-13');
    expect(s.financed).toBe(100000);
    expect(s.toPay).toBe(60000);
    expect(s.balanceAfter).toBe(100000);
    expect(statementFor(debt, '2027-01', 0, '2027-01-20').toPay).toBe(50000);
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

describe('traspasos de tarjeta a cuenta', () => {
  const tx = (o: Partial<Transaction>): Transaction => ({ id: 'x', type: 'expense', description: '', categoryId: 'c', amountCents: 0, date: '2026-12-05', ...o });
  const transfer = [
    tx({ id: 'a', type: 'income', amountCents: 20000, transferId: 't1' }),
    tx({ id: 'b', amountCents: 20000, cardId: 'card', transferId: 't1' })
  ];

  it('sube el saldo de la cuenta sin contar como ingreso ni gasto', () => {
    expect(totals(transfer)).toMatchObject({ income: 0, expense: 0, balance: 20000 });
  });

  it('suma a lo gastado en la tarjeta para el próximo cargo', () => {
    expect(cardSpent(transfer, 'card', '2026-12')).toBe(20000);
  });
})

describe('préstamo recibido en la cuenta', () => {
  it('sube el saldo sin contar como ingreso del mes', () => {
    const received: Transaction = { id: 'l', type: 'income', description: 'Préstamo', categoryId: 'c', amountCents: 500000, date: '2026-12-05', loanOf: 'debt' };
    expect(totals([received])).toMatchObject({ income: 0, expense: 0, balance: 500000 });
  });
});
