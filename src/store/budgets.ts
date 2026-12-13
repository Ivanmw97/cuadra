import { defineStore } from 'pinia';
import type { Budget } from '../types/Budget';
import { getRepositories } from '../repositories';
import { errorMessage } from '../lib/errors';

export const useBudgetStore = defineStore('budgets', {
  state: () => ({
    budgets: [] as Budget[],
    currentMonth: new Date().toISOString().substring(0, 7),
    isLoading: false,
    error: ''
  }),

  actions: {
    async loadBudgets() {
      this.budgets = [];
      const repos = getRepositories();
      if (!repos) return;

      this.isLoading = true;
      this.error = '';
      try {
        this.budgets = await repos.budgets.list();
      } catch (error) {
        this.error = errorMessage(error) || 'Could not load budgets';
      } finally {
        this.isLoading = false;
      }
    },

    async addBudget(budget: Omit<Budget, 'id'>) {
      const repos = getRepositories();
      if (!repos) return;

      this.error = '';
      try {
        const created = await repos.budgets.add({ ...budget, month: this.currentMonth });
        this.budgets.push(created);
        return created;
      } catch (error) {
        this.error = errorMessage(error) || 'Could not add the budget';
      }
    },

    async updateBudget(category: string, budget_limit: number) {
      const repos = getRepositories();
      const budget = this.budgets.find(b => b.category === category);
      if (!repos || !budget) return;

      this.error = '';
      try {
        const updated = { ...budget, budget_limit, month: this.currentMonth };
        await repos.budgets.update(updated);
        Object.assign(budget, updated);
      } catch (error) {
        this.error = errorMessage(error) || 'Could not update the budget';
      }
    },

    async removeBudget(category: string) {
      const repos = getRepositories();
      const budget = this.budgets.find(b => b.category === category);
      if (!repos || !budget?.id) return;

      this.error = '';
      try {
        await repos.budgets.remove(budget.id);
        this.budgets = this.budgets.filter(b => b.id !== budget.id);
      } catch (error) {
        this.error = errorMessage(error) || 'Could not delete the budget';
      }
    },

    async checkMonthlyReset() {
      const newMonth = new Date().toISOString().substring(0, 7);
      if (this.currentMonth !== newMonth) {
        this.currentMonth = newMonth;
        await this.loadBudgets();
      }
    }
  }
});
