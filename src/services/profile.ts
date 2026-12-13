import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { ProfileData } from '../types/Profile';

export const profileService = {
  async get(userId: string): Promise<ProfileData | null> {
    const snapshot = await getDoc(doc(db, 'users', userId));
    return snapshot.exists() ? (snapshot.data() as ProfileData) : null;
  },

  async save(userId: string, data: Partial<ProfileData>): Promise<void> {
    await setDoc(doc(db, 'users', userId), data, { merge: true });
  },

  async ensure(userId: string, defaults: ProfileData): Promise<void> {
    const snapshot = await getDoc(doc(db, 'users', userId));
    if (!snapshot.exists()) await setDoc(doc(db, 'users', userId), defaults);
  }
};
