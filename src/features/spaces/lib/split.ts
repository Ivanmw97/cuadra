import type { SharedExpense } from '../types/Space';

// Reparte en partes iguales; los céntimos sobrantes van a los primeros para que la suma cuadre exacta.
export function equalSplit(amountCents: number, memberIds: string[]): Record<string, number> {
  if (memberIds.length === 0) return {};
  const base = Math.floor(amountCents / memberIds.length);
  const remainder = amountCents - base * memberIds.length;
  return Object.fromEntries(memberIds.map((id, i) => [id, base + (i < remainder ? 1 : 0)]));
}

export function splitTotal(split: Record<string, number>): number {
  return Object.values(split).reduce((sum, cents) => sum + cents, 0);
}

// Saldo por miembro: positivo = le deben, negativo = debe. Solo cuentan los gastos "por pagar".
export function balances(expenses: SharedExpense[], memberIds: string[]): Record<string, number> {
  const result = Object.fromEntries(memberIds.map(id => [id, 0])) as Record<string, number>;
  for (const expense of expenses) {
    if (expense.status !== 'pending') continue;
    if (expense.payment && expense.payment.state !== 'accepted') continue;
    result[expense.paidBy] = (result[expense.paidBy] ?? 0) + expense.amountCents;
    for (const [id, owed] of Object.entries(expense.split)) result[id] = (result[id] ?? 0) - owed;
  }
  return result;
}

export interface Transfer {
  from: string;
  to: string;
  cents: number;
}

// Propone el menor número razonable de pagos: el que más debe paga al que más le deben.
export function settlements(balance: Record<string, number>): Transfer[] {
  const debtors = Object.entries(balance).filter(([, v]) => v < 0).map(([id, v]) => ({ id, cents: -v })).sort((a, b) => b.cents - a.cents);
  const creditors = Object.entries(balance).filter(([, v]) => v > 0).map(([id, v]) => ({ id, cents: v })).sort((a, b) => b.cents - a.cents);
  const transfers: Transfer[] = [];

  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const cents = Math.min(debtors[d].cents, creditors[c].cents);
    if (cents > 0) transfers.push({ from: debtors[d].id, to: creditors[c].id, cents });
    debtors[d].cents -= cents;
    creditors[c].cents -= cents;
    if (debtors[d].cents === 0) d++;
    if (creditors[c].cents === 0) c++;
  }
  return transfers;
}
