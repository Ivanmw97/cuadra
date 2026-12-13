export type DebtKind = 'card' | 'loan' | 'other';

export interface FinancingPlan {
  id: string;
  name: string;
  totalCents: number;
  months: number;
  startMonth: string;
  // Mes (AAAA-MM) de los gastos de tarjeta que se financiaron con este plan; no existe para las financiaciones previas.
  source?: string;
}

export interface Debt {
  id: string;
  name: string;
  kind: DebtKind;
  balanceCents: number;
  limitCents: number;
  aprPercent: number;
  minPaymentCents: number;
  dueDay: number;
  // Financiaciones de una tarjeta: cada una se paga en cuotas iguales desde `startMonth` (mes del cargo en que cae la primera).
  plans?: FinancingPlan[];
  // Último mes ya liquidado; los siguientes se cobran solos cuando llega su fecha.
  closedThrough?: string;
  // Diseño visual elegido para una tarjeta; sin él se usa el predeterminado.
  skin?: string;
  // Icono de un préstamo u otra deuda (lib/icons.ts).
  icon?: string;
  // Entidad o persona de la que viene un préstamo.
  lender?: string;
  // Cuenta de la que se cobra la tarjeta o el préstamo, y en la que entra el dinero de un préstamo.
  accountId?: string;
}
