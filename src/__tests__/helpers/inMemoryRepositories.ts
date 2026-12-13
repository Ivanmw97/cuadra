import type { Repositories, Repository } from '../../repositories/types';
import type { Transaction } from '../../types/Transaction';
import type { Budget } from '../../types/Budget';
import type { Category } from '../../types/Category';
import type { RecurringRule } from '../../types/Recurring';
import type { Goal } from '../../types/Goal';

export function createInMemoryRepository<T extends { id?: string }>(): Repository<T> & { failWith(error: Error | null): void } {
  let items: T[] = [];
  let nextId = 1;
  let failure: Error | null = null;
  const guard = () => {
    if (failure) throw failure;
  };

  return {
    failWith(error) {
      failure = error;
    },
    async list() {
      guard();
      return [...items];
    },
    async add(item) {
      guard();
      const created = { ...item, id: `id-${nextId++}` } as T;
      items.push(created);
      return created;
    },
    async update(item) {
      guard();
      items = items.map(existing => (existing.id === item.id ? item : existing));
    },
    async remove(id) {
      guard();
      items = items.filter(existing => existing.id !== id);
    }
  };
}

export function createInMemoryRepositories() {
  return {
    transactions: createInMemoryRepository<Transaction>(),
    budgets: createInMemoryRepository<Budget>(),
    categories: createInMemoryRepository<Category>(),
    recurring: createInMemoryRepository<RecurringRule>(),
    goals: createInMemoryRepository<Goal>()
  } satisfies Repositories;
}
