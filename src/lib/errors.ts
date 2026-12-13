const AUTH_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.',
  'auth/email-already-in-use': 'Ya existe una cuenta con este correo.',
  'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
  'auth/invalid-email': 'El correo no es válido.',
  'auth/too-many-requests': 'Demasiados intentos. Prueba de nuevo en un rato.',
  'auth/network-request-failed': 'Sin conexión. Revisa tu red.',
  'auth/popup-closed-by-user': 'Has cancelado el inicio de sesión.',
  'auth/popup-blocked': 'El navegador ha bloqueado la ventana de acceso.',
  'auth/requires-recent-login': 'Vuelve a iniciar sesión para hacer esto.',
  'auth/expired-action-code': 'El enlace ha caducado. Pide uno nuevo.',
  'auth/invalid-action-code': 'El enlace no es válido o ya se usó.',
  'permission-denied': 'No tienes permiso para hacer esto.'
};

export function errorMessage(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && AUTH_MESSAGES[code]) return AUTH_MESSAGES[code];
  return error instanceof Error ? error.message : '';
}
