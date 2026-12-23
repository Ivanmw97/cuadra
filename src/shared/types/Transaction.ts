export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  type: TransactionType;
  description: string;
  categoryId: string;
  amountCents: number;
  date: string;
  // Cuenta de la que sale o en la que entra el dinero; sin ella se usa la cuenta principal.
  accountId?: string;
  recurringId?: string;
  goalId?: string;
  debtId?: string;
  // Gasto pagado con una tarjeta de crédito: cuenta como gasto al comprar, pero el dinero sale de la cuenta cuando se cobra la tarjeta.
  cardId?: string;
  // Cargo mensual de una tarjeta (cuota fija + gastos sin financiar). Mueve dinero de la cuenta, pero no es un gasto nuevo.
  statementOf?: string;
  // Traspaso de tarjeta a cuenta: las dos mitades comparten este id. Mueve dinero, pero no es ingreso ni gasto.
  transferId?: string;
  // Dinero de un préstamo que entra en la cuenta (id de la deuda). Sube el saldo, pero no es un ingreso.
  loanOf?: string;
  // Movimiento que viene de un espacio compartido. Un gasto con `spaceExpenseId` es lo que pagaste tú; un ingreso es un reembolso.
  spaceId?: string;
  spaceExpenseId?: string;
}
