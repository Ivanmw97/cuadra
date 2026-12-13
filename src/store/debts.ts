import { defineStore } from 'pinia';
import type { Debt } from '../types/Debt';
import { getRepositories } from '../repositories';
import { attempt } from '../lib/attempt';

export const useDebtStore = defineStore('debts', {
  state: () => ({
    debts: [] as Debt[],
    isLoading: false,
    error: ''
  }),

  actions: {
    async load() {
      this.debts = [];
      const repos = getRepositories();
      if (!repos) return;

      this.isLoading = true;
      const list = await attempt(m => (this.error = m), 'No se pudieron cargar las deudas', () => repos.debts.list());
      if (list) this.debts = list;
      this.isLoading = false;
    },

    async add(debt: Omit<Debt, 'id'>) {
      const repos = getRepositories();
      if (!repos) return;

      const created = await attempt(m => (this.error = m), 'No se pudo crear la deuda', () => repos.debts.add(debt));
      if (created) this.debts = [...this.debts, created];
      return created;
    },

    async update(updated: Debt) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo actualizar la deuda', async () => {
        await repos.debts.update(updated);
        return true;
      });
      if (done) this.debts = this.debts.map(g => (g.id === updated.id ? updated : g));
      return !!done;
    },

    async remove(id: string) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo borrar la deuda', async () => {
        await repos.debts.remove(id);
        return true;
      });
      if (done) this.debts = this.debts.filter(g => g.id !== id);
      return !!done;
    }
  }
});
