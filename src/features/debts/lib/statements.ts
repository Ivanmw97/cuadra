import { currentMonth, daysInMonth, shiftMonth } from '@/shared/lib/dates';
import type { Debt, FinancingPlan } from '@/shared/types/Debt';
import type { Transaction } from '@/shared/types/Transaction';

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

const monthsBetween = (from: string, to: string) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5)) - Number(from.slice(5));

// Cuotas iguales; la última absorbe el céntimo que sobre del reparto.
export function planPayment(plan: FinancingPlan, month: string): number {
  const index = monthsBetween(plan.startMonth, month);
  if (index < 0 || index >= plan.months) return 0;
  const base = Math.floor(plan.totalCents / plan.months);
  return index === plan.months - 1 ? plan.totalCents - base * (plan.months - 1) : base;
}

export function planPaidCount(plan: FinancingPlan, month: string): number {
  return Math.min(Math.max(monthsBetween(plan.startMonth, month) + 1, 0), plan.months);
}

// Lo que queda por pagar del plan una vez cobrado el cargo de `month`; no cuenta hasta el mes en que se financia.
export function planRemaining(plan: FinancingPlan, month: string): number {
  if (plan.source && month < plan.source) return 0;
  const count = planPaidCount(plan, month);
  const base = Math.floor(plan.totalCents / plan.months);
  return plan.totalCents - (count === plan.months ? plan.totalCents : base * count);
}

export const usesPlans = (debt: Debt) => debt.kind === 'card' && debt.plans !== undefined;

export const plansBalance = (plans: FinancingPlan[], month: string) => plans.reduce((sum, p) => sum + planRemaining(p, month), 0);

export function statementFor(debt: Debt, month: string, spent: number, today: string): Statement {
  const chargeOn = chargeDate(debt, month);
  if (usesPlans(debt)) {
    const plans = debt.plans ?? [];
    const financed = plans.filter(p => p.source === month).reduce((sum, p) => sum + p.totalCents, 0);
    const fixed = plans.reduce((sum, p) => sum + planPayment(p, month), 0);
    return {
      month,
      spent,
      financed: Math.min(financed, spent),
      interest: 0,
      fixed,
      toPay: fixed + spent - Math.min(financed, spent),
      balanceAfter: plansBalance(plans, month),
      chargeOn,
      due: chargeOn <= today
    };
  }
  const interest = Math.round((debt.balanceCents * debt.aprPercent) / 1200);
  const owed = debt.balanceCents + interest;
  const fixed = Math.min(debt.minPaymentCents, owed);
  return {
    month,
    spent,
    financed: 0,
    interest,
    fixed,
    toPay: fixed + spent,
    balanceAfter: owed - fixed,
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

// Meses que faltan para liquidar una deuda con pago fijo y los intereses que costará; null si el pago no cubre ni los intereses.
export function payoff(balanceCents: number, aprPercent: number, paymentCents: number): { months: number; interestCents: number } | null {
  if (balanceCents <= 0 || paymentCents <= 0) return null;
  let balance = balanceCents;
  let interestCents = 0;
  for (let months = 1; months <= 600; months++) {
    const interest = Math.round((balance * aprPercent) / 1200);
    interestCents += interest;
    balance += interest - paymentCents;
    if (balance <= 0) return { months, interestCents };
    if (interest >= paymentCents) return null;
  }
  return null;
}
