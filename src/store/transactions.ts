import { defineStore } from 'pinia';
import type { Transaction } from '@/shared/types/Transaction';
import { getRepositories } from '@/shared/data';
import { attempt } from '@/shared/lib/attempt';
import { inMonth } from '@/shared/lib/summary';

const byDateDesc = (a: Transaction, b: Transaction) => b.date.localeCompare(a.date);

export const useTransactionStore = defineStore('transactions', {
  state: () => ({
    transactions: [] as Transaction[],
    isLoading: false,
    error: ''
  }),

  getters: {
    byMonth: (state) => (month: string) => inMonth(state.transactions, month)
  },

  actions: {
    async load() {
      this.transactions = [];
      const repos = getRepositories();
      if (!repos) return;

      this.isLoading = true;
      const list = await attempt(m => (this.error = m), 'No se pudieron cargar los movimientos', () => repos.transactions.list());
      if (list) this.transactions = list.sort(byDateDesc);
      this.isLoading = false;
    },

    // Con `id` la escritura es idempotente: los movimientos generados solos no se duplican si dos cargas coinciden.
    async add(transaction: Omit<Transaction, 'id'>, id?: string) {
      const repos = getRepositories();
      if (!repos) return;

      const created = await attempt(m => (this.error = m), 'No se pudo guardar el movimiento', () => (id ? repos.transactions.set(id, transaction) : repos.transactions.add(transaction)));
      if (created) this.transactions = [...this.transactions.filter(t => t.id !== created.id), created].sort(byDateDesc);
      return created;
    },

    async update(updated: Transaction) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo actualizar el movimiento', async () => {
        await repos.transactions.update(updated);
        return true;
      });
      if (done) this.transactions = this.transactions.map(t => (t.id === updated.id ? updated : t)).sort(byDateDesc);
      return !!done;
    },

    async remove(id: string) {
      const repos = getRepositories();
      if (!repos) return false;

      const target = this.transactions.find(t => t.id === id);
      const ids = target?.transferId ? this.transactions.filter(t => t.transferId === target.transferId).map(t => t.id) : [id];
      const done = await attempt(m => (this.error = m), 'No se pudo borrar el movimiento', async () => {
        for (const removeId of ids) await repos.transactions.remove(removeId);
        return true;
      });
      if (done) this.transactions = this.transactions.filter(t => !ids.includes(t.id));
      return !!done;
    }
  }
});
