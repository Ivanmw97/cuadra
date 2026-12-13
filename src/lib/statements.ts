import { currentMonth, daysInMonth, shiftMonth } from './dates';
import type { Debt } from '../types/Debt';
import type { Transaction } from '../types/Transaction';

export interface Statement {
  month: string;
  spent: number;
  financed: number;
  interest: number;
  fixed: number;
  // Lo que sale de la cuenta en la fecha de cobro.
  toPay: number;
  balanceAfter: number;
  chargeOn: string;
  due: boolean;
}

const MAX_MONTHS = 60;

const pad = (n: number) => String(n).padStart(2, '0');

// Las tarjetas cobran el mes siguiente a las compras; el resto de deudas, en el propio mes.
export function chargeDate(debt: Debt, month: string): string {
  const base = debt.kind === 'card' ? shiftMonth(month, 1) : month;
  return `${base}-${pad(Math.min(debt.dueDay > 0 ? debt.dueDay : 1, daysInMonth(base)))}`;
}

export function cardSpent(transactions: Transaction[], cardId: string, month: string): number {
  return transactions
    .filter(t => t.cardId === cardId && t.type === 'expense' && t.date.startsWith(month))
    .reduce((sum, t) => sum + t.amountCents, 0);
}

export function statementFor(debt: Debt, month: string, spent: number, today: string): Statement {
  const financed = Math.min(Math.max(debt.financed?.[month] ?? 0, 0), spent);
  const interest = Math.round((debt.balanceCents * debt.aprPercent) / 1200);
  const owed = debt.balanceCents + interest;
  const fixed = Math.min(debt.minPaymentCents, owed);
  const chargeOn = chargeDate(debt, month);
  return {
    month,
    spent,
    financed,
    interest,
    fixed,
    toPay: fixed + spent - financed,
    balanceAfter: owed - fixed + financed,
    chargeOn,
    due: chargeOn <= today
  };
}

// Meses pendientes de liquidar, encadenados: la deuda que queda de uno es el punto de partida del siguiente.
export function statementsFor(debt: Debt, transactions: Transaction[], today: string): Statement[] {
  const thisMonth = currentMonth();
  let month = shiftMonth(debt.closedThrough ?? shiftMonth(thisMonth, -1), 1);
  let running = debt;
  const list: Statement[] = [];
  while (month <= thisMonth && list.length < MAX_MONTHS) {
    const spent = debt.kind === 'card' ? cardSpent(transactions, debt.id, month) : 0;
    const statement = statementFor(running, month, spent, today);
    list.push(statement);
    running = { ...running, balanceCents: statement.balanceAfter };
    month = shiftMonth(month, 1);
  }
  return list;
}

// Gasto de tarjeta que aún no se ha cobrado, para calcular cuánto crédito queda disponible.
export function unsettledSpent(debt: Debt, transactions: Transaction[], today: string): number {
  return statementsFor(debt, transactions, today).reduce((sum, s) => sum + s.spent, 0);
}
