export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  type: TransactionType;
  description: string;
  categoryId: string;
  amountCents: number;
  date: string;
  recurringId?: string;
  goalId?: string;
  debtId?: string;
  // Gasto pagado con una tarjeta de crédito: cuenta como gasto al comprar, pero el dinero sale de la cuenta cuando se cobra la tarjeta.
  cardId?: string;
  // Cargo mensual de una tarjeta (cuota fija + gastos sin financiar). Mueve dinero de la cuenta, pero no es un gasto nuevo.
  statementOf?: string;
}
