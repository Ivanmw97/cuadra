import { defineStore } from 'pinia';
import type { CategoryRule } from '@/shared/types/CategoryRule';
import { getRepositories } from '@/shared/data';
import { attempt } from '@/shared/lib/attempt';

export const useCategoryRuleStore = defineStore('categoryRules', {
  state: () => ({
    rules: [] as CategoryRule[],
    error: ''
  }),

  actions: {
    async load() {
      this.rules = [];
      const repos = getRepositories();
      if (!repos) return;
      const list = await attempt(m => (this.error = m), 'No se pudieron cargar las reglas', () => repos.categoryRules.list());
      if (list) this.rules = list;
    },

    async add(rule: Omit<CategoryRule, 'id'>) {
      const repos = getRepositories();
      if (!repos) return;
      const created = await attempt(m => (this.error = m), 'No se pudo guardar la regla', () => repos.categoryRules.add(rule));
      if (created) this.rules = [...this.rules, created];
      return created;
    },

    async update(rule: CategoryRule) {
      const repos = getRepositories();
      if (!repos) return false;
      const done = await attempt(m => (this.error = m), 'No se pudo actualizar la regla', async () => {
        await repos.categoryRules.update(rule);
        return true;
      });
      if (done) this.rules = this.rules.map(r => (r.id === rule.id ? rule : r));
      return !!done;
    },

    async remove(id: string) {
      const repos = getRepositories();
      if (!repos) return false;
      const done = await attempt(m => (this.error = m), 'No se pudo borrar la regla', async () => {
        await repos.categoryRules.remove(id);
        return true;
      });
      if (done) this.rules = this.rules.filter(r => r.id !== id);
      return !!done;
    }
  }
});
