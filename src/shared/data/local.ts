import type { Repository } from './types';

export function createLocalRepository<T extends { id?: string }>(storageKey: string): Repository<T> {
  const read = (): T[] => {
    const raw = localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as T[]) : [];
  };
  const write = (items: T[]) => localStorage.setItem(storageKey, JSON.stringify(items));

  return {
    async list() {
      return read();
    },
    async add(item) {
      const created = { ...item, id: crypto.randomUUID() } as T;
      write([...read(), created]);
      return created;
    },
    async set(id, item) {
      const created = { ...item, id } as T;
      const items = read();
      write(items.some(existing => existing.id === id) ? items.map(existing => (existing.id === id ? created : existing)) : [...items, created]);
      return created;
    },
    async modify(id, change) {
      const items = read();
      const current = items.find(existing => existing.id === id);
      if (!current) return null;
      const next = change(current);
      if (!next) return null;
      const updated = { ...next, id } as T;
      write(items.map(existing => (existing.id === id ? updated : existing)));
      return updated;
    },
    async update(item) {
      write(read().map(existing => (existing.id === item.id ? item : existing)));
    },
    async remove(id) {
      write(read().filter(existing => existing.id !== id));
    }
  };
}
