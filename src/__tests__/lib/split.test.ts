import { describe, it, expect } from 'vitest';
import { balances, equalSplit, settlements, splitTotal } from '../../lib/split';
import { expensesOfYear, monthSummaries, personRows, summarizeMonth } from '../../lib/spaceMonths';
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

describe('espacios mes a mes', () => {
  const at = (id: string, date: string, paidBy: string, cents: number, status: SharedExpense['status'] = 'pending'): SharedExpense => ({
    id, description: id, amountCents: cents, paidBy, date, split: equalSplit(cents, ['a', 'b']), status
  });
  const list = [at('luz-abr', '2026-04-10', 'a', 6000), at('agua-abr', '2026-04-12', 'b', 2000, 'paid'), at('luz-may', '2026-05-09', 'b', 4000)];

  it('agrupa por mes, del más reciente al más antiguo', () => {
    expect(monthSummaries(list, ['a', 'b']).map(m => [m.month, m.count, m.totalCents])).toEqual([['2026-05', 1, 4000], ['2026-04', 2, 8000]]);
  });

  it('calcula quién debe a quién en cada mes con lo que sigue por pagar', () => {
    const [may, april] = monthSummaries(list, ['a', 'b']);
    expect(may.transfers).toEqual([{ from: 'a', to: 'b', cents: 2000 }]);
    expect(april.transfers).toEqual([{ from: 'b', to: 'a', cents: 3000 }]);
    expect(april.settled).toBe(false);
  });

  it('marca un mes como saldado cuando nada queda por pagar', () => {
    expect(summarizeMonth([at('x', '2026-03-01', 'a', 1000, 'paid')], '2026-03', ['a', 'b']).settled).toBe(true);
  });

  it('resume por persona lo puesto y lo que le corresponde, con el saldo de lo que falta por pagar', () => {
    expect(personRows(list, ['a', 'b'])).toEqual([
      { id: 'a', paidCents: 6000, shareCents: 6000, balanceCents: 1000 },
      { id: 'b', paidCents: 6000, shareCents: 6000, balanceCents: -1000 }
    ]);
  });
});

describe('espacios por año', () => {
  it('separa los gastos por año', () => {
    const e = (date: string): SharedExpense => ({ id: date, description: 'x', amountCents: 100, paidBy: 'a', date, split: { a: 100 }, status: 'pending' });
    expect(expensesOfYear([e('2025-12-31'), e('2026-01-01')], 2026).map(x => x.id)).toEqual(['2026-01-01']);
  });
});

describe('pagos entre miembros', () => {
  const payment = (state: 'proposed' | 'accepted' | 'rejected'): SharedExpense => ({ id: 'p', description: 'Pago', amountCents: 4000, paidBy: 'b', date: '2026-12-10', split: { a: 4000 }, status: 'pending', payment: { to: 'a', state } });
  const rent: SharedExpense = { id: 'r', description: 'Alquiler', amountCents: 8000, paidBy: 'a', date: '2026-12-01', split: { a: 4000, b: 4000 }, status: 'pending' };

  it('un pago aceptado reduce lo que se debe; uno propuesto o rechazado no cuenta', () => {
    expect(balances([rent, payment('accepted')], ['a', 'b'])).toEqual({ a: 0, b: 0 });
    expect(balances([rent, payment('proposed')], ['a', 'b'])).toEqual({ a: 4000, b: -4000 });
    expect(balances([rent, payment('rejected')], ['a', 'b'])).toEqual({ a: 4000, b: -4000 });
  });

  it('los pagos no cuentan como gasto del mes', () => {
    expect(summarizeMonth([rent, payment('accepted')], '2026-12', ['a', 'b'])).toMatchObject({ count: 1, totalCents: 8000 });
  });
});
