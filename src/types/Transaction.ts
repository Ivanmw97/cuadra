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
}
