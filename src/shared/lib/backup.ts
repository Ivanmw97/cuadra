import type { Transaction } from '@/shared/types/Transaction';
import type { Category } from '@/shared/types/Category';
import type { Budget } from '@/shared/types/Budget';
import type { RecurringRule } from '@/shared/types/Recurring';
import type { Goal } from '@/shared/types/Goal';
import type { Debt } from '@/shared/types/Debt';
import type { Account } from '@/shared/types/Account';
import type { CategoryRule } from '@/shared/types/CategoryRule';

// La versión 1 no traía cuentas ni reglas de categorización; se sigue leyendo.
export interface Backup {
  version: 1 | 2;
  exportedAt: string;
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: RecurringRule[];
  goals: Goal[];
  debts: Debt[];
  accounts: Account[];
  categoryRules: CategoryRule[];
}

export function buildBackup(data: Omit<Backup, 'version' | 'exportedAt'>): string {
  const backup: Backup = { version: 2, exportedAt: new Date().toISOString(), ...data };
  return JSON.stringify(backup, null, 2);
}

const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

// Copias hechas a mano o por scripts pueden no traer id: se deriva del contenido para que importarlas dos veces no duplique.
function contentId(prefix: string, item: object): string {
  let hash = 5381;
  for (const char of JSON.stringify(item)) hash = ((hash << 5) + hash + char.charCodeAt(0)) | 0;
  return `${prefix}-${(hash >>> 0).toString(36)}`;
}

function withIds<T extends object>(prefix: string, value: unknown): T[] {
  if (!isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map(item => (typeof item.id === 'string' && item.id ? item : { ...item, id: contentId(prefix, item) }) as T);
}

export function parseBackup(text: string): Backup {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es una copia válida.');
  }
  if ((raw?.version !== 1 && raw?.version !== 2) || !isArray(raw.transactions) || !isArray(raw.categories)) {
    throw new Error('El archivo no es una copia de seguridad de Cuadra.');
  }
  return {
    version: raw.version,
    exportedAt: String(raw.exportedAt ?? ''),
    categories: withIds<Category>('category', raw.categories),
    transactions: withIds<Transaction>('transaction', raw.transactions),
    budgets: withIds<Budget>('budget', raw.budgets),
    recurring: withIds<RecurringRule>('recurring', raw.recurring),
    goals: withIds<Goal>('goal', raw.goals),
    debts: withIds<Debt>('debt', raw.debts),
    accounts: withIds<Account>('account', raw.accounts),
    categoryRules: withIds<CategoryRule>('rule', raw.categoryRules)
  };
}
