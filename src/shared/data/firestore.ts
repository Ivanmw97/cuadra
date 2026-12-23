import { addDoc, collection, deleteDoc, doc, getDocs, runTransaction, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import type { Repository } from './types';

export function createFirestoreRepository<T extends { id?: string }>(
  userId: string,
  collectionName: string
): Repository<T> {
  const col = collection(db, 'users', userId, collectionName);

  return {
    async list() {
      const snapshot = await getDocs(col);
      return snapshot.docs.map(d => ({ ...d.data(), id: d.id }) as T);
    },
    async add(item) {
      const ref = await addDoc(col, item);
      return { ...item, id: ref.id } as T;
    },
    async set(id, item) {
      await setDoc(doc(col, id), item);
      return { ...item, id } as T;
    },
    async modify(id, change) {
      const ref = doc(col, id);
      return runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists()) return null;
        const next = change({ ...snapshot.data(), id } as T);
        if (!next) return null;
        transaction.set(ref, next);
        return { ...next, id } as T;
      });
    },
    async update(item) {
      const { id, ...data } = item;
      if (!id) throw new Error('Cannot update a document without id');
      await setDoc(doc(col, id), data);
    },
    async remove(id) {
      await deleteDoc(doc(col, id));
    }
  };
}
