import type { Transaction } from '../types/Transaction';
import type { Category } from '../types/Category';
import { daysInMonth, monthOf } from './dates';

export function inMonth(transactions: Transaction[], month: string): Transaction[] {
  return transactions.filter(t => monthOf(t.date) === month);
}

// Un gasto con tarjeta cuenta al comprar, pero el dinero sale de la cuenta con el cargo mensual, que a su vez no es un gasto nuevo.
// Traspasos, préstamos recibidos y reembolsos de espacios mueven dinero, pero no son ingresos ni gastos.
export const isMovement = (t: Transaction) => !!t.transferId || !!t.loanOf || (t.type === 'income' && !!t.spaceId);
const isSpending = (t: Transaction) => t.type === 'expense' && !t.statementOf && !isMovement(t);
const isCashOut = (t: Transaction) => t.type === 'expense' && !t.cardId;

export function totals(transactions: Transaction[]) {
  let income = 0;
  let cashIn = 0;
  let expense = 0;
  let cashOut = 0;
  for (const t of transactions) {
    if (t.type === 'income') cashIn += t.amountCents;
    if (t.type === 'income' && !isMovement(t)) income += t.amountCents;
    if (isSpending(t)) expense += t.amountCents;
    if (isCashOut(t)) cashOut += t.amountCents;
  }
  const balance = cashIn - cashOut;
  const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;
  return { income, expense, balance, savingsRate };
}

export interface CategoryTotal {
  categoryId: string;
  name: string;
  color: number;
  cents: number;
}

export function expensesByCategory(transactions: Transaction[], categories: Category[]): CategoryTotal[] {
  const sums = new Map<string, number>();
  for (const t of transactions) {
    if (isSpending(t)) sums.set(t.categoryId, (sums.get(t.categoryId) ?? 0) + t.amountCents);
  }
  return [...sums.entries()]
    .map(([categoryId, cents]) => {
      const category = categories.find(c => c.id === categoryId);
      return { categoryId, name: category?.name ?? 'Sin categoría', color: category?.color ?? 4, cents };
    })
    .sort((a, b) => b.cents - a.cents);
}

export function spentByCategory(transactions: Transaction[]): Map<string, number> {
  const sums = new Map<string, number>();
  for (const t of transactions) {
    if (isSpending(t)) sums.set(t.categoryId, (sums.get(t.categoryId) ?? 0) + t.amountCents);
  }
  return sums;
}

// Saldo acumulado al final de cada día del mes, hasta `lastDay`.
export function balanceSeries(transactions: Transaction[], month: string, lastDay: number): number[] {
  const delta = new Array<number>(lastDay).fill(0);
  for (const t of inMonth(transactions, month)) {
    const day = Number(t.date.slice(8, 10));
    if (day <= lastDay && (t.type === 'income' || isCashOut(t))) delta[day - 1] += t.type === 'income' ? t.amountCents : -t.amountCents;
  }
  let running = 0;
  return delta.map(d => (running += d));
}

export function dailyExpenses(transactions: Transaction[], month: string): number[] {
  const days = new Array<number>(daysInMonth(month)).fill(0);
  for (const t of inMonth(transactions, month)) {
    if (isSpending(t)) days[Number(t.date.slice(8, 10)) - 1] += t.amountCents;
  }
  return days;
}

// Estima el saldo a fin de mes manteniendo el ritmo de gasto de lo que va de mes.
export function projectedBalance(income: number, expense: number, elapsedDays: number, month: string): number {
  if (elapsedDays <= 0) return income - expense;
  const projectedExpense = Math.round((expense / elapsedDays) * daysInMonth(month));
  return income - Math.max(projectedExpense, expense);
}

// Con historial se estima el resto del mes con lo que se gastó en esos mismos días el mes anterior, que respeta gastos grandes como el alquiler.
export function projectedBalanceFromHistory(balance: number, previousMonth: Transaction[], elapsedDays: number): number {
  const remaining = previousMonth
    .filter(t => isCashOut(t) && !t.statementOf && Number(t.date.slice(8, 10)) > elapsedDays)
    .reduce((sum, t) => sum + t.amountCents, 0);
  return balance - remaining;
}

export interface MonthPoint {
  month: string;
  income: number;
  expense: number;
}

export function monthlyTotals(transactions: Transaction[], months: string[]): MonthPoint[] {
  return months.map(month => {
    const { income, expense } = totals(inMonth(transactions, month));
    return { month, income, expense };
  });
}
