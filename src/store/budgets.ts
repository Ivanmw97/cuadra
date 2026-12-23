import { defineStore } from 'pinia';
import type { Budget } from '@/shared/types/Budget';
import { getRepositories } from '@/shared/data';
import { attempt } from '@/shared/lib/attempt';

export const useBudgetStore = defineStore('budgets', {
  state: () => ({
    budgets: [] as Budget[],
    isLoading: false,
    error: ''
  }),

  actions: {
    async load() {
      this.budgets = [];
      const repos = getRepositories();
      if (!repos) return;

      this.isLoading = true;
      const list = await attempt(m => (this.error = m), 'No se pudieron cargar los presupuestos', () => repos.budgets.list());
      if (list) this.budgets = list;
      this.isLoading = false;
    },

    async add(budget: Omit<Budget, 'id'>) {
      const repos = getRepositories();
      if (!repos) return;

      const created = await attempt(m => (this.error = m), 'No se pudo crear el presupuesto', () => repos.budgets.add(budget));
      if (created) this.budgets = [...this.budgets, created];
      return created;
    },

    async update(updated: Budget) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo actualizar el presupuesto', async () => {
        await repos.budgets.update(updated);
        return true;
      });
      if (done) this.budgets = this.budgets.map(b => (b.id === updated.id ? updated : b));
      return !!done;
    },

    async remove(id: string) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo borrar el presupuesto', async () => {
        await repos.budgets.remove(id);
        return true;
      });
      if (done) this.budgets = this.budgets.filter(b => b.id !== id);
      return !!done;
    }
  }
});
