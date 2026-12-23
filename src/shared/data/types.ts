import type { Transaction } from '../types/Transaction';
import type { Budget } from '../types/Budget';
import type { Category } from '../types/Category';
import type { RecurringRule } from '../types/Recurring';
import type { Goal } from '../types/Goal';
import type { Debt } from '../types/Debt';
import type { Account } from '../types/Account';
import type { CategoryRule } from '../types/CategoryRule';

export interface Repository<T extends { id?: string }> {
  list(): Promise<T[]>;
  add(item: Omit<T, 'id'>): Promise<T>;
  // Crea o reemplaza con un id elegido: repetir la misma escritura no duplica el documento.
  set(id: string, item: Omit<T, 'id'>): Promise<T>;
  // Lee y escribe en una sola operación atómica: `change` recibe lo guardado ahora y devuelve el nuevo valor, o null para no escribir.
  modify(id: string, change: (current: T) => Omit<T, 'id'> | null): Promise<T | null>;
  update(item: T): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface Repositories {
  transactions: Repository<Transaction>;
  budgets: Repository<Budget>;
  categories: Repository<Category>;
  recurring: Repository<RecurringRule>;
  goals: Repository<Goal>;
  debts: Repository<Debt>;
  accounts: Repository<Account>;
  categoryRules: Repository<CategoryRule>;
}
