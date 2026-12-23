import { defineStore } from 'pinia';
import type { Account } from '@/shared/types/Account';
import { getRepositories } from '@/shared/data';
import { attempt } from '@/shared/lib/attempt';
import { mainAccountId } from '@/shared/lib/accounts';

export const useAccountStore = defineStore('accounts', {
  state: () => ({
    accounts: [] as Account[],
    isLoading: false,
    error: ''
  }),

  getters: {
    byId: (state) => (id: string | undefined) => state.accounts.find(a => a.id === id),
    active: (state) => state.accounts.filter(a => !a.archived),
    mainId: (state) => mainAccountId(state.accounts)
  },

  actions: {
    async load() {
      this.accounts = [];
      const repos = getRepositories();
      if (!repos) return;

      this.isLoading = true;
      const list = await attempt(m => (this.error = m), 'No se pudieron cargar las cuentas', async () => {
        const existing = await repos.accounts.list();
        if (existing.length > 0) return existing;
        // La primera vez se crea la cuenta principal, donde caen los movimientos que ya existían.
        // El id fijo evita dos cuentas principales si dos cargas llegan a la vez.
        return [await repos.accounts.set('main-account', { name: 'Cuenta principal', kind: 'checking', initialCents: 0, color: 0, main: true, initialSet: false })];
      });
      if (list) this.accounts = list;
      this.isLoading = false;
    },

    async add(account: Omit<Account, 'id'>) {
      const repos = getRepositories();
      if (!repos) return;

      const created = await attempt(m => (this.error = m), 'No se pudo crear la cuenta', () => repos.accounts.add(account));
      if (created) this.accounts = [...this.accounts, created];
      return created;
    },

    async update(updated: Account) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo actualizar la cuenta', async () => {
        await repos.accounts.update(updated);
        return true;
      });
      if (done) this.accounts = this.accounts.map(a => (a.id === updated.id ? updated : a));
      return !!done;
    },

    async setMain(id: string) {
      for (const account of this.accounts) {
        if (!!account.main === (account.id === id)) continue;
        if (!(await this.update({ ...account, main: account.id === id }))) return false;
      }
      return true;
    },

    async remove(id: string) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo borrar la cuenta', async () => {
        await repos.accounts.remove(id);
        return true;
      });
      if (done) this.accounts = this.accounts.filter(a => a.id !== id);
      return !!done;
    }
  }
});
