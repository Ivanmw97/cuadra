import { defineStore } from 'pinia';
import type { Goal } from '@/shared/types/Goal';
import { getRepositories } from '@/shared/data';
import { attempt } from '@/shared/lib/attempt';
import { currentMonth, today } from '@/shared/lib/dates';
import { dueContributions } from '../lib/goals';
import { useCategoryStore } from '../../../store/categories';
import { useTransactionStore } from '../../../store/transactions';

export const useGoalStore = defineStore('goals', {
  state: () => ({
    goals: [] as Goal[],
    isLoading: false,
    error: ''
  }),

  actions: {
    async load() {
      this.goals = [];
      const repos = getRepositories();
      if (!repos) return;

      this.isLoading = true;
      const list = await attempt(m => (this.error = m), 'No se pudieron cargar las metas', () => repos.goals.list());
      if (list) this.goals = list;
      this.isLoading = false;
    },

    async add(goal: Omit<Goal, 'id'>) {
      const repos = getRepositories();
      if (!repos) return;

      const created = await attempt(m => (this.error = m), 'No se pudo crear la meta', () => repos.goals.add(goal));
      if (created) this.goals = [...this.goals, created];
      return created;
    },

    async update(updated: Goal) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo actualizar la meta', async () => {
        await repos.goals.update(updated);
        return true;
      });
      if (done) this.goals = this.goals.map(g => (g.id === updated.id ? updated : g));
      return !!done;
    },

    // Aplica las aportaciones fijas mensuales que ya tocaban.
    async applyDue() {
      const transactions = useTransactionStore();
      const categories = useCategoryStore();
      let created = 0;

      for (const goal of [...this.goals]) {
        const { list, closedThrough } = dueContributions(goal, today(), currentMonth());
        if (!closedThrough) continue;
        const added = list.reduce((sum, c) => sum + c.cents, 0);

        if (!(await this.update({ ...goal, savedCents: goal.savedCents + added, closedThrough }))) continue;
        if (list.length === 0) continue;

        const category = await categories.ensure('Ahorro', 'expense', 0);
        if (!category) continue;
        for (const contribution of list) {
          const saved = await transactions.add({
            type: 'expense',
            description: `Aportación mensual a ${goal.name}`,
            categoryId: category.id,
            amountCents: contribution.cents,
            date: contribution.date,
            goalId: goal.id
          }, `goal-${goal.id}-${contribution.date}`);
          if (saved) created++;
        }
      }
      return created;
    },

    async remove(id: string) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo borrar la meta', async () => {
        await repos.goals.remove(id);
        return true;
      });
      if (done) this.goals = this.goals.filter(g => g.id !== id);
      return !!done;
    }
  }
});
