import type { Repositories, Repository } from '@/shared/data/types';
import type { Backup } from '@/shared/lib/backup';
import type { Account } from '@/shared/types/Account';

export interface RestoreSummary {
  added: number;
  // Movimientos nuevos, que es lo que se le cuenta a la persona.
  transactions: number;
  existing: number;
  skipped: number;
  // Gastos de un espacio que la cuenta no tiene: pasan a ser personales.
  detachedExpenses: number;
  // Reembolsos de un espacio que la cuenta no tiene: conservan el enlace para no contar como ingreso.
  orphanReimbursements: number;
}

export interface RestoreOptions {
  // Espacios que la cuenta ve. Si no se indica, los enlaces a espacios no se tocan.
  spaceIds?: Set<string>;
}

const CHUNK = 20;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function inChunks<T>(items: T[], work: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += CHUNK) await Promise.all(items.slice(i, i + CHUNK).map(work));
}

function strip<T extends { id?: string }>(item: T): Omit<T, 'id'> {
  const { id: _id, ...rest } = item;
  void _id;
  return rest;
}

// Fusiona la copia con lo que ya hay, por id: lo que ya existe no se toca y repetir la restauración no duplica nada.
export async function restoreBackup(backup: Backup, repos: Repositories, options: RestoreOptions = {}): Promise<RestoreSummary> {
  const summary: RestoreSummary = { added: 0, transactions: 0, existing: 0, skipped: 0, detachedExpenses: 0, orphanReimbursements: 0 };

  async function write<T extends { id?: string }>(repo: Repository<T>, items: T[], known: Set<string>) {
    const fresh = items.filter(item => {
      if (known.has(item.id as string)) {
        summary.existing++;
        return false;
      }
      return true;
    });
    await inChunks(fresh, async item => {
      await repo.set(item.id as string, strip(item));
      summary.added++;
    });
  }

  const [categories, accounts, budgets, rules, transactions, recurring, goals, debts] = await Promise.all([
    repos.categories.list(), repos.accounts.list(), repos.budgets.list(), repos.categoryRules.list(),
    repos.transactions.list(), repos.recurring.list(), repos.goals.list(), repos.debts.list()
  ]);
  const ids = (list: { id?: string }[]) => new Set(list.map(item => item.id as string));

  // Una categoría con el mismo nombre y tipo que otra ya existente se reutiliza en vez de duplicarla.
  const categoryMap = new Map<string, string>();
  const newCategories = backup.categories.filter(category => {
    const same = categories.find(c => c.id === category.id) ?? categories.find(c => c.type === category.type && c.name.toLowerCase() === category.name.toLowerCase());
    if (same) {
      categoryMap.set(category.id, same.id);
      if (same.id === category.id) summary.existing++;
      return false;
    }
    categoryMap.set(category.id, category.id);
    return true;
  });
  await write(repos.categories, newCategories, new Set());

  // La cuenta principal de la copia ocupa el lugar de la que ya hay; si esa aún no tenía saldo, hereda el de la copia.
  const accountMap = new Map<string, string>();
  const mainTarget = accounts.find(a => a.main);
  const newAccounts: Account[] = [];
  for (const account of backup.accounts) {
    if (accounts.some(a => a.id === account.id)) {
      accountMap.set(account.id, account.id);
      summary.existing++;
    } else if (account.main && mainTarget) {
      accountMap.set(account.id, mainTarget.id);
      if (mainTarget.initialSet === false) {
        await repos.accounts.update({ ...mainTarget, ...strip(account), id: mainTarget.id, main: true });
        summary.added++;
      } else summary.existing++;
    } else {
      accountMap.set(account.id, account.id);
      newAccounts.push(account);
    }
  }
  await write(repos.accounts, newAccounts, new Set());

  const mapCategory = (id: string) => categoryMap.get(id);
  const mapAccount = <T extends { accountId?: string }>(item: T): T => (item.accountId && accountMap.has(item.accountId) ? { ...item, accountId: accountMap.get(item.accountId) } : item);

  await write(repos.debts, backup.debts.map(mapAccount), ids(debts));
  await write(repos.goals, backup.goals, ids(goals));

  const budgetCategories = new Set(budgets.map(b => b.categoryId));
  const newBudgets = [];
  for (const budget of backup.budgets) {
    const categoryId = mapCategory(budget.categoryId);
    if (!categoryId) summary.skipped++;
    else if (!budgetCategories.has(categoryId) || budgets.some(b => b.id === budget.id)) newBudgets.push({ ...budget, categoryId });
  }
  await write(repos.budgets, newBudgets, ids(budgets));

  const patterns = new Set(rules.map(r => r.pattern));
  const newRules = [];
  for (const rule of backup.categoryRules) {
    const categoryId = mapCategory(rule.categoryId);
    if (!categoryId) summary.skipped++;
    else if (!patterns.has(rule.pattern) || rules.some(r => r.id === rule.id)) newRules.push({ ...rule, categoryId });
  }
  await write(repos.categoryRules, newRules, ids(rules));

  const mappedRecurring = [];
  for (const rule of backup.recurring) {
    const categoryId = mapCategory(rule.categoryId);
    if (categoryId) mappedRecurring.push(mapAccount({ ...rule, categoryId }));
    else summary.skipped++;
  }
  await write(repos.recurring, mappedRecurring, ids(recurring));

  // Un enlace a un espacio que la cuenta no ve no se puede editar desde ningún sitio: el gasto se vuelve personal;
  // el reembolso conserva el enlace para seguir sin contar como ingreso.
  const withKnownSpace = <T extends { type: string; spaceId?: string; spaceExpenseId?: string }>(t: T): T => {
    if (!t.spaceId || !options.spaceIds || options.spaceIds.has(t.spaceId)) return t;
    if (t.type === 'income') {
      summary.orphanReimbursements++;
      return t;
    }
    summary.detachedExpenses++;
    const { spaceId: _space, spaceExpenseId: _expense, ...rest } = t;
    void _space;
    void _expense;
    return rest as T;
  };

  const mappedTransactions = [];
  for (const t of backup.transactions) {
    const categoryId = mapCategory(t.categoryId);
    const valid = categoryId && typeof t.description === 'string' && Number.isFinite(t.amountCents) && DATE.test(t.date) && (t.type === 'expense' || t.type === 'income');
    if (valid) mappedTransactions.push(mapAccount(withKnownSpace({ ...t, categoryId })));
    else summary.skipped++;
  }
  const before = summary.added;
  await write(repos.transactions, mappedTransactions, ids(transactions));
  summary.transactions = summary.added - before;

  return summary;
}
