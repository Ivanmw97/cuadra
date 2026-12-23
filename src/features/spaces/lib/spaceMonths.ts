import { balances, settlements, type Transfer } from './split';
import { monthOf } from '@/shared/lib/dates';
import type { SharedExpense } from '../types/Space';

export interface MonthSummary {
  month: string;
  count: number;
  totalCents: number;
  // Lo que aún falta por pagar entre los miembros ese mes.
  transfers: Transfer[];
  settled: boolean;
}

export const expensesOfMonth = (expenses: SharedExpense[], month: string) => expenses.filter(e => monthOf(e.date) === month);

export function summarizeMonth(expenses: SharedExpense[], month: string, memberIds: string[]): MonthSummary {
  const items = expensesOfMonth(expenses, month);
  const transfers = settlements(balances(items, memberIds));
  const spending = items.filter(e => !e.payment);
  return {
    month,
    count: spending.length,
    totalCents: spending.reduce((sum, e) => sum + e.amountCents, 0),
    transfers,
    settled: spending.length > 0 && !items.some(e => e.status === 'pending')
  };
}

// Meses con gastos, del más reciente al más antiguo.
export function monthSummaries(expenses: SharedExpense[], memberIds: string[]): MonthSummary[] {
  const months = [...new Set(expenses.map(e => monthOf(e.date)))].sort().reverse();
  return months.map(month => summarizeMonth(expenses, month, memberIds));
}

export interface PersonRow {
  id: string;
  paidCents: number;
  shareCents: number;
  balanceCents: number;
}

// Lo que cada miembro ha puesto y le corresponde en el periodo, y su saldo con lo que sigue por pagar.
export function personRows(expenses: SharedExpense[], memberIds: string[]): PersonRow[] {
  const balance = balances(expenses, memberIds);
  const spending = expenses.filter(e => !e.payment);
  return memberIds.map(id => ({
    id,
    paidCents: spending.filter(e => e.paidBy === id).reduce((sum, e) => sum + e.amountCents, 0),
    shareCents: spending.reduce((sum, e) => sum + (e.split[id] ?? 0), 0),
    balanceCents: balance[id] ?? 0
  }));
}

export const expensesOfYear = (expenses: SharedExpense[], year: number) => expenses.filter(e => e.date.startsWith(`${year}-`));
