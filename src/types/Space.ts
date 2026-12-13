export interface SpaceMember {
  name: string;
  email: string;
}

export interface SpaceLook {
  skin: string;
  icon: string;
}

export interface Space {
  id: string;
  name: string;
  ownerId: string;
  memberIds: string[];
  members: Record<string, SpaceMember>;
  // Correos en minúsculas pendientes de aceptar la invitación.
  invitedEmails: string[];
  // Portada del espacio: diseño (lib/cardSkins.ts) e icono (lib/icons.ts).
  skin?: string;
  icon?: string;
}

export type ExpenseStatus = 'pending' | 'paid' | 'settled';

export interface SharedExpense {
  id: string;
  description: string;
  amountCents: number;
  paidBy: string;
  date: string;
  // Cuánto corresponde a cada miembro; suma exactamente amountCents.
  split: Record<string, number>;
  status: ExpenseStatus;
  notes?: string;
}
