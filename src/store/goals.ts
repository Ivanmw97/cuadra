import { defineStore } from 'pinia';
import type { Goal } from '../types/Goal';
import { getRepositories } from '../repositories';
import { attempt } from '../lib/attempt';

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
