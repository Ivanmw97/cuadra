import { defineStore } from 'pinia';
import type { RecurringRule } from '@/shared/types/Recurring';
import { getRepositories } from '@/shared/data';
import { attempt } from '@/shared/lib/attempt';
import { dueOccurrences } from '../lib/recurring';
import { today } from '@/shared/lib/dates';
import { useTransactionStore } from '../../../store/transactions';

export const useRecurringStore = defineStore('recurring', {
  state: () => ({
    rules: [] as RecurringRule[],
    isLoading: false,
    error: ''
  }),

  actions: {
    async load() {
      this.rules = [];
      const repos = getRepositories();
      if (!repos) return;

      this.isLoading = true;
      const list = await attempt(m => (this.error = m), 'No se pudieron cargar los recurrentes', () => repos.recurring.list());
      if (list) this.rules = list;
      this.isLoading = false;
    },

    async add(rule: Omit<RecurringRule, 'id'>) {
      const repos = getRepositories();
      if (!repos) return;

      const created = await attempt(m => (this.error = m), 'No se pudo crear el recurrente', () => repos.recurring.add(rule));
      if (created) this.rules = [...this.rules, created];
      return created;
    },

    async update(updated: RecurringRule) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo actualizar el recurrente', async () => {
        await repos.recurring.update(updated);
        return true;
      });
      if (done) this.rules = this.rules.map(r => (r.id === updated.id ? updated : r));
      return !!done;
    },

    async remove(id: string) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo borrar el recurrente', async () => {
        await repos.recurring.remove(id);
        return true;
      });
      if (done) this.rules = this.rules.filter(r => r.id !== id);
      return !!done;
    },

    // Crea los movimientos que ya tocaban. Se ejecuta al abrir la app: sin servidor no hay otro momento.
    async applyDue() {
      const transactions = useTransactionStore();
      let created = 0;

      for (const rule of this.rules.filter(r => r.active)) {
        const { dates, nextDate } = dueOccurrences(rule, today());
        if (dates.length === 0) continue;

        // Se avanza la regla antes de crear los movimientos: si falla a medias, no se duplican al reabrir.
        const advanced = await this.update({ ...rule, nextDate });
        if (!advanced) continue;

        for (const date of dates) {
          const added = await transactions.add({
            type: rule.type,
            description: rule.description,
            categoryId: rule.categoryId,
            amountCents: rule.amountCents,
            date,
            recurringId: rule.id,
            ...(rule.cardId ? { cardId: rule.cardId } : {}),
            ...(rule.accountId ? { accountId: rule.accountId } : {})
          }, `recurring-${rule.id}-${date}`);
          if (added) created++;
        }
      }
      return created;
    }
  }
});
