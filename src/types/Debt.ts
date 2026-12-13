export type DebtKind = 'card' | 'loan' | 'other';

export interface Debt {
  id: string;
  name: string;
  kind: DebtKind;
  balanceCents: number;
  limitCents: number;
  aprPercent: number;
  minPaymentCents: number;
  dueDay: number;
  // Gasto del mes (AAAA-MM) de la tarjeta que se financia en vez de pagarlo entero en el cargo.
  financed?: Record<string, number>;
  // Último mes ya liquidado; los siguientes se cobran solos cuando llega su fecha.
  closedThrough?: string;
}
