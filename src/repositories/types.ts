import type { Transaction } from '../types/Transaction';
import type { Budget } from '../types/Budget';

export interface Repository<T extends { id?: string }> {
  list(): Promise<T[]>;
  add(item: Omit<T, 'id'>): Promise<T>;
  update(item: T): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface Repositories {
  transactions: Repository<Transaction>;
  budgets: Repository<Budget>;
}
