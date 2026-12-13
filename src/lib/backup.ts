import type { Transaction } from '../types/Transaction';
import type { Category } from '../types/Category';
import type { Budget } from '../types/Budget';
import type { RecurringRule } from '../types/Recurring';
import type { Goal } from '../types/Goal';
import type { Debt } from '../types/Debt';

export interface Backup {
  version: 1;
  exportedAt: string;
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: RecurringRule[];
  goals: Goal[];
  debts: Debt[];
}

export function buildBackup(data: Omit<Backup, 'version' | 'exportedAt'>): string {
  const backup: Backup = { version: 1, exportedAt: new Date().toISOString(), ...data };
  return JSON.stringify(backup, null, 2);
}

const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

export function parseBackup(text: string): Backup {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es una copia válida.');
  }
  if (raw?.version !== 1 || !isArray(raw.transactions) || !isArray(raw.categories)) {
    throw new Error('El archivo no es una copia de seguridad de Cuadra.');
  }
  return {
    version: 1,
    exportedAt: String(raw.exportedAt ?? ''),
    categories: raw.categories as Category[],
    transactions: raw.transactions as Transaction[],
    budgets: (isArray(raw.budgets) ? raw.budgets : []) as Budget[],
    recurring: (isArray(raw.recurring) ? raw.recurring : []) as RecurringRule[],
    goals: (isArray(raw.goals) ? raw.goals : []) as Goal[],
    debts: (isArray(raw.debts) ? raw.debts : []) as Debt[]
  };
}
