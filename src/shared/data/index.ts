import { useUserStore } from '../session/user';
import type { Repositories, Repository } from './types';
import { createLocalRepository } from './local';
import { createFirestoreRepository } from './firestore';

const COLLECTIONS = ['transactions', 'budgets', 'categories', 'recurring', 'goals', 'debts', 'accounts', 'categoryRules'] as const;

export function getRepositories(): Repositories | null {
  const userStore = useUserStore();

  const build = (create: (name: string) => Repository<never>) =>
    Object.fromEntries(COLLECTIONS.map(name => [name, create(name)])) as unknown as Repositories;

  if (userStore.isGuestMode) {
    return build(name => createLocalRepository<never>(`guest_${name}`));
  }

  if (!userStore.user) return null;

  const userId = userStore.user.id;
  return build(name => createFirestoreRepository<never>(userId, name));
}
