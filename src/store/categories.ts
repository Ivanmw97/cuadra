import { defineStore } from 'pinia';
import type { Category } from '@/shared/types/Category';
import type { TransactionType } from '@/shared/types/Transaction';
import { getRepositories } from '@/shared/data';
import { attempt } from '@/shared/lib/attempt';
import { DEFAULT_CATEGORIES } from '../lib/defaults';

export const useCategoryStore = defineStore('categories', {
  state: () => ({
    categories: [] as Category[],
    isLoading: false,
    error: ''
  }),

  getters: {
    byId: (state) => (id: string) => state.categories.find(c => c.id === id),
    ofType: (state) => (type: TransactionType) => state.categories.filter(c => c.type === type)
  },

  actions: {
    async load() {
      this.categories = [];
      const repos = getRepositories();
      if (!repos) return;

      this.isLoading = true;
      const list = await attempt(m => (this.error = m), 'No se pudieron cargar las categorías', async () => {
        const existing = await repos.categories.list();
        if (existing.length > 0) return existing;
        // La primera vez se siembran las categorías por defecto para que la app sea usable al momento.
        // Con id fijo, dos cargas o dos dispositivos que siembran a la vez escriben los mismos documentos.
        return Promise.all(DEFAULT_CATEGORIES.map((category, index) => repos.categories.set(`default-${index}`, category)));
      });
      if (list) this.categories = list;
      this.isLoading = false;
    },

    async add(category: Omit<Category, 'id'>) {
      const repos = getRepositories();
      if (!repos) return;

      const created = await attempt(m => (this.error = m), 'No se pudo crear la categoría', () => repos.categories.add(category));
      if (created) this.categories = [...this.categories, created];
      return created;
    },

    // Las secciones de Ahorros y Deudas registran sus movimientos en categorías propias, creadas la primera vez que hacen falta.
    async ensure(name: string, type: TransactionType, color: number) {
      const existing = this.categories.find(c => c.type === type && c.name.toLowerCase() === name.toLowerCase());
      return existing ?? (await this.add({ name, type, color }));
    },

    async update(updated: Category) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo actualizar la categoría', async () => {
        await repos.categories.update(updated);
        return true;
      });
      if (done) this.categories = this.categories.map(c => (c.id === updated.id ? updated : c));
      return !!done;
    },

    async remove(id: string) {
      const repos = getRepositories();
      if (!repos) return false;

      const done = await attempt(m => (this.error = m), 'No se pudo borrar la categoría', async () => {
        await repos.categories.remove(id);
        return true;
      });
      if (done) this.categories = this.categories.filter(c => c.id !== id);
      return !!done;
    }
  }
});
