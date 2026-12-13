const AUTH_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Invalid email or password',
  'auth/wrong-password': 'Invalid email or password',
  'auth/user-not-found': 'Invalid email or password',
  'auth/email-already-in-use': 'An account with this email already exists',
  'auth/weak-password': 'Password must be at least 6 characters',
  'auth/invalid-email': 'Invalid email address',
  'auth/too-many-requests': 'Too many attempts. Try again later',
  'auth/network-request-failed': 'Network error. Check your connection',
  'auth/popup-closed-by-user': 'Sign-in was cancelled',
  'auth/popup-blocked': 'The sign-in popup was blocked by the browser',
  'auth/requires-recent-login': 'Please sign in again to do this',
  'auth/expired-action-code': 'This link has expired. Please request a new one',
  'auth/invalid-action-code': 'This link is invalid or was already used',
  'permission-denied': 'You do not have permission to do this'
};

export function errorMessage(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && AUTH_MESSAGES[code]) return AUTH_MESSAGES[code];
  return error instanceof Error ? error.message : '';
}
