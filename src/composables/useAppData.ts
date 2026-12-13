import { useAccountStore } from '../store/accounts';
import { useCategoryRuleStore } from '../store/categoryRules';
import { useBudgetStore } from '../store/budgets';
import { useCategoryStore } from '../store/categories';
import { useDebtStore } from '../store/debts';
import { useGoalStore } from '../store/goals';
import { useRecurringStore } from '../store/recurring';
import { useSpaceStore } from '../store/spaces';
import { useTransactionStore } from '../store/transactions';
import { useToast } from './useToast';

export function useAppData() {
  const categories = useCategoryStore();
  const transactions = useTransactionStore();
  const budgets = useBudgetStore();
  const goals = useGoalStore();
  const debts = useDebtStore();
  const recurring = useRecurringStore();
  const spaces = useSpaceStore();
  const accounts = useAccountStore();
  const rules = useCategoryRuleStore();
  const toast = useToast();

  async function loadAll() {
    await Promise.all([categories.load(), transactions.load(), budgets.load(), goals.load(), debts.load(), recurring.load(), spaces.load(), accounts.load(), rules.load()]);
    spaces.startSync();
    const created = await recurring.applyDue();
    const settled = (await debts.settleDue()) + (await goals.applyDue());
    if (settled > 0) toast.success(settled === 1 ? 'Se ha aplicado 1 cargo o aportación' : `Se han aplicado ${settled} cargos y aportaciones`);
    if (created > 0) toast.success(created === 1 ? 'Se ha añadido 1 movimiento recurrente' : `Se han añadido ${created} movimientos recurrentes`);
  }

  return { loadAll };
}
