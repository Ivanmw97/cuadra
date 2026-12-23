import { createLocalRepository } from '@/shared/data/local';
import { buildBackup } from '@/shared/lib/backup';
import type { Account } from '@/shared/types/Account';
import type { Budget } from '@/shared/types/Budget';
import type { Category } from '@/shared/types/Category';
import type { CategoryRule } from '@/shared/types/CategoryRule';
import type { Debt } from '@/shared/types/Debt';
import type { Goal } from '@/shared/types/Goal';
import type { RecurringRule } from '@/shared/types/Recurring';
import type { Transaction } from '@/shared/types/Transaction';

// Las categorías y la cuenta principal se crean solas al abrir la app: no son datos de la persona.
const PERSONAL = ['transactions', 'budgets', 'recurring', 'goals', 'debts'];

function readList(name: string): unknown[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(`guest_${name}`) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Al entrar con una cuenta se borran los datos de invitado: esto dice si hay algo que avisar.
export function hasGuestData(): boolean {
  return PERSONAL.some(name => readList(name).length > 0);
}

export async function guestBackupText(): Promise<string> {
  const list = <T extends { id?: string }>(name: string) => createLocalRepository<T>(`guest_${name}`).list();
  const [categories, transactions, budgets, recurring, goals, debts, accounts, categoryRules] = await Promise.all([
    list<Category>('categories'), list<Transaction>('transactions'), list<Budget>('budgets'), list<RecurringRule>('recurring'),
    list<Goal>('goals'), list<Debt>('debts'), list<Account>('accounts'), list<CategoryRule>('categoryRules')
  ]);
  return buildBackup({ categories, transactions, budgets, recurring, goals, debts, accounts, categoryRules });
}
