import { addDoc, collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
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
