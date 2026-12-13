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
}
