import { defineStore } from 'pinia';
import type { Transaction } from '../types/Transaction';
import { getRepositories } from '../repositories';
import { errorMessage } from '../lib/errors';

const byDateDesc = (a: Transaction, b: Transaction) => b.date.localeCompare(a.date);

export const useTransactionStore = defineStore('transactions', {
  state: () => ({
    transactions: [] as Transaction[],
    isLoading: false,
    error: ''
  }),

  getters: {
    getTransactionsByMonth: (state) => (month: string) => {
      return state.transactions.filter(t => t.date.startsWith(month));
    },

    availableMonths: (state) => {
      const months = new Set(state.transactions.map(t => t.date.substring(0, 7)));
      return Array.from(months).sort().reverse();
    },

    currentMonthTransactions: (state) => {
      const currentMonth = new Date().toISOString().substring(0, 7);
      return state.transactions.filter(t => t.date.startsWith(currentMonth));
    }
  },

  actions: {
    async loadTransactions() {
      this.transactions = [];
      const repos = getRepositories();
      if (!repos) return;

      this.isLoading = true;
      this.error = '';
      try {
        this.transactions = (await repos.transactions.list()).sort(byDateDesc);
      } catch (error) {
        this.error = errorMessage(error) || 'Could not load transactions';
      } finally {
        this.isLoading = false;
      }
    },

    async addTransaction(transaction: Omit<Transaction, 'id'>) {
      const repos = getRepositories();
      if (!repos) return;

      this.error = '';
      try {
        const created = await repos.transactions.add(transaction);
        this.transactions.push(created);
        return created;
      } catch (error) {
        this.error = errorMessage(error) || 'Could not add the transaction';
      }
    },

    async updateTransaction(updated: Transaction) {
      const repos = getRepositories();
      if (!repos) return;

      this.error = '';
      try {
        await repos.transactions.update(updated);
        const index = this.transactions.findIndex(t => t.id === updated.id);
        if (index !== -1) this.transactions[index] = updated;
      } catch (error) {
        this.error = errorMessage(error) || 'Could not update the transaction';
      }
    },

    async removeTransaction(id: string) {
      const repos = getRepositories();
      if (!repos) return;

      this.error = '';
      try {
        await repos.transactions.remove(id);
        this.transactions = this.transactions.filter(t => t.id !== id);
      } catch (error) {
        this.error = errorMessage(error) || 'Could not delete the transaction';
      }
    }
  }
});
