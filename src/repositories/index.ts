import { useUserStore } from '../store/user';
import type { Transaction } from '../types/Transaction';
import type { Budget } from '../types/Budget';
import type { Repositories } from './types';
import { createLocalRepository } from './local';
import { createFirestoreRepository } from './firestore';

export function getRepositories(): Repositories | null {
  const userStore = useUserStore();

  if (userStore.isGuestMode) {
    return {
      transactions: createLocalRepository<Transaction>('guest_transactions'),
      budgets: createLocalRepository<Budget>('guest_budgets')
    };
  }

  if (!userStore.user) return null;

  return {
    transactions: createFirestoreRepository<Transaction>(userStore.user.id, 'transactions'),
    budgets: createFirestoreRepository<Budget>(userStore.user.id, 'budgets')
  };
}
