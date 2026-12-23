export interface AppUser {
  id: string;
  email: string;
  createdAt: string | null;
  providers: string[];
  // Las reglas de invitación a espacios necesitarán un correo verificado (documentacion/propuesta-reglas.md).
  emailVerified: boolean;
}
