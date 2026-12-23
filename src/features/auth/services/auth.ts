import {
  EmailAuthProvider,
  GoogleAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  isSignInWithEmailLink,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPopup,
  signOut as firebaseSignOut,
  updatePassword,
  verifyPasswordResetCode,
  type User
} from 'firebase/auth';
import { auth } from '@/shared/data/firebase';
import type { AppUser } from '@/shared/types/AppUser';

const EMAIL_LINK_KEY = 'emailForSignIn';

function toAppUser(user: User): AppUser {
  return {
    id: user.uid,
    email: user.email ?? '',
    createdAt: user.metadata.creationTime ? new Date(user.metadata.creationTime).toISOString() : null,
    providers: user.providerData.map(p => p.providerId),
    emailVerified: user.emailVerified
  };
}

export const authService = {
  async currentUser(): Promise<AppUser | null> {
    await auth.authStateReady();
    return auth.currentUser ? toAppUser(auth.currentUser) : null;
  },

  onChange(callback: (user: AppUser | null) => void): () => void {
    return onAuthStateChanged(auth, user => callback(user ? toAppUser(user) : null));
  },

  async signInWithEmail(email: string, password: string, remember: boolean): Promise<AppUser> {
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    return toAppUser(user);
  },

  async signUpWithEmail(email: string, password: string): Promise<AppUser> {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    return toAppUser(user);
  },

  async signInWithGoogle(): Promise<{ user: AppUser; displayName: string | null }> {
    const { user } = await signInWithPopup(auth, new GoogleAuthProvider());
    return { user: toAppUser(user), displayName: user.displayName };
  },

  // El enlace vuelve a la pantalla de acceso; el correo se guarda para completarlo en este mismo navegador.
  async sendEmailLink(email: string): Promise<void> {
    await sendSignInLinkToEmail(auth, email, { url: `${window.location.origin}${import.meta.env.BASE_URL}auth`, handleCodeInApp: true });
    window.localStorage.setItem(EMAIL_LINK_KEY, email);
  },

  isEmailLink(url: string): boolean {
    return isSignInWithEmailLink(auth, url);
  },

  savedEmailLinkAddress(): string {
    return window.localStorage.getItem(EMAIL_LINK_KEY) ?? '';
  },

  async signInWithEmailLink(email: string, url: string): Promise<AppUser> {
    await setPersistence(auth, browserLocalPersistence);
    const { user } = await signInWithEmailLink(auth, email, url);
    window.localStorage.removeItem(EMAIL_LINK_KEY);
    return toAppUser(user);
  },

  async sendVerification(): Promise<void> {
    if (auth.currentUser) await sendEmailVerification(auth.currentUser);
  },

  sendPasswordReset(email: string): Promise<void> {
    return sendPasswordResetEmail(auth, email);
  },

  verifyResetCode(code: string): Promise<string> {
    return verifyPasswordResetCode(auth, code);
  },

  confirmPasswordReset(code: string, newPassword: string): Promise<void> {
    return confirmPasswordReset(auth, code, newPassword);
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const user = auth.currentUser;
    if (!user?.email) throw new Error('Not signed in');
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
    await updatePassword(user, newPassword);
  },

  signOut(): Promise<void> {
    return firebaseSignOut(auth);
  }
};
