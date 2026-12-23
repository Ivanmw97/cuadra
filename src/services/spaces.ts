import {
  addDoc, arrayRemove, arrayUnion, collection, deleteDoc, doc, getDocs, onSnapshot, query, setDoc, updateDoc, where
} from 'firebase/firestore';
import { db } from '@/shared/data/firebase';
import type { SharedExpense, Space, SpaceLook, SpaceMember } from '../types/Space';

// Se resuelve al usarla para no tocar Firestore al importar el módulo.
const spacesCol = () => collection(db, 'spaces');
const expensesOf = (spaceId: string) => collection(db, 'spaces', spaceId, 'expenses');

const toSpace = (id: string, data: Record<string, unknown>) => ({ ...data, id }) as Space;

export const spacesService = {
  async listMine(userId: string): Promise<Space[]> {
    const snap = await getDocs(query(spacesCol(), where('memberIds', 'array-contains', userId)));
    return snap.docs.map(d => toSpace(d.id, d.data()));
  },

  // Los avisos de escucha devuelven la función que los detiene.
  // `pending` son los espacios que aún no ha confirmado el servidor: sus gastos no se pueden leer hasta entonces.
  watchMine(userId: string, onData: (spaces: Space[], pending: Set<string>) => void, onError: (error: Error) => void): () => void {
    return onSnapshot(
      query(spacesCol(), where('memberIds', 'array-contains', userId)),
      { includeMetadataChanges: true },
      snap => onData(snap.docs.map(d => toSpace(d.id, d.data())), new Set(snap.docs.filter(d => d.metadata.hasPendingWrites).map(d => d.id))),
      onError
    );
  },

  watchInvites(email: string, onData: (spaces: Space[]) => void, onError: (error: Error) => void): () => void {
    return onSnapshot(query(spacesCol(), where('invitedEmails', 'array-contains', email.toLowerCase())), snap => onData(snap.docs.map(d => toSpace(d.id, d.data()))), onError);
  },

  watchExpenses(spaceId: string, onData: (expenses: SharedExpense[]) => void, onError: (error: Error) => void): () => void {
    return onSnapshot(expensesOf(spaceId), snap => onData(snap.docs.map(d => ({ ...d.data(), id: d.id }) as SharedExpense)), onError);
  },

  async listInvites(email: string): Promise<Space[]> {
    const snap = await getDocs(query(spacesCol(), where('invitedEmails', 'array-contains', email.toLowerCase())));
    return snap.docs.map(d => toSpace(d.id, d.data()));
  },

  async create(name: string, ownerId: string, owner: SpaceMember, look: SpaceLook): Promise<Space> {
    const data = { name, ownerId, memberIds: [ownerId], members: { [ownerId]: owner }, invitedEmails: [] as string[], ...look };
    const ref = await addDoc(spacesCol(), data);
    return { ...data, id: ref.id };
  },

  setLook(spaceId: string, look: SpaceLook) {
    return updateDoc(doc(spacesCol(), spaceId), look);
  },

  // Se conserva su ficha en `members` para que sus gastos antiguos sigan mostrando el nombre.
  leave(space: Space, userId: string) {
    const rest = space.memberIds.filter(id => id !== userId);
    return updateDoc(doc(spacesCol(), space.id), { memberIds: arrayRemove(userId), ...(space.ownerId === userId && rest.length ? { ownerId: rest[0] } : {}) });
  },

  async remove(spaceId: string) {
    const snap = await getDocs(expensesOf(spaceId));
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
    await deleteDoc(doc(spacesCol(), spaceId));
  },

  invite(spaceId: string, email: string) {
    return updateDoc(doc(spacesCol(), spaceId), { invitedEmails: arrayUnion(email.toLowerCase()) });
  },

  cancelInvite(spaceId: string, email: string) {
    return updateDoc(doc(spacesCol(), spaceId), { invitedEmails: arrayRemove(email.toLowerCase()) });
  },

  accept(spaceId: string, userId: string, member: SpaceMember) {
    return updateDoc(doc(spacesCol(), spaceId), {
      memberIds: arrayUnion(userId),
      [`members.${userId}`]: member,
      invitedEmails: arrayRemove(member.email.toLowerCase())
    });
  },

  decline(spaceId: string, email: string) {
    return updateDoc(doc(spacesCol(), spaceId), { invitedEmails: arrayRemove(email.toLowerCase()) });
  },

  async listExpenses(spaceId: string): Promise<SharedExpense[]> {
    const snap = await getDocs(expensesOf(spaceId));
    return snap.docs.map(d => ({ ...d.data(), id: d.id }) as SharedExpense);
  },

  async addExpense(spaceId: string, expense: Omit<SharedExpense, 'id'>): Promise<SharedExpense> {
    const ref = await addDoc(expensesOf(spaceId), expense);
    return { ...expense, id: ref.id };
  },

  async updateExpense(spaceId: string, expense: SharedExpense): Promise<void> {
    const { id, ...data } = expense;
    await setDoc(doc(expensesOf(spaceId), id), data);
  },

  removeExpense(spaceId: string, id: string) {
    return deleteDoc(doc(expensesOf(spaceId), id));
  }
};
