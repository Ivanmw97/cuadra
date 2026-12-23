export interface SpaceMember {
  name: string;
  email: string;
}

// 'ongoing': gastos del día a día que se ven mes a mes (casa, piso, pareja). 'project': un viaje o evento con un único reparto.
export type SpaceKind = 'ongoing' | 'project';

export interface SpaceLook {
  skin: string;
  icon: string;
  kind: SpaceKind;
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
  // Los espacios anteriores a este campo se tratan como 'project'.
  kind?: SpaceKind;
}

export type ExpenseStatus = 'pending' | 'paid' | 'settled';

// Un pago entre miembros para saldar deudas. `proposed`: lo registró quien paga y falta que lo acepte quien recibe.
export type PaymentState = 'proposed' | 'accepted' | 'rejected';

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
  // Si es un pago: lo paga `paidBy` y lo recibe `to`, que aparece como único miembro de `split`.
  payment?: { to: string; state: PaymentState };
}
