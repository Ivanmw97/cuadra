import type { TransactionType } from './Transaction';

export type Frequency = 'weekly' | 'monthly' | 'yearly';

export interface RecurringRule {
  id: string;
  type: TransactionType;
  description: string;
  categoryId: string;
  amountCents: number;
  frequency: Frequency;
  // Próxima fecha en la que se generará el movimiento.
  nextDate: string;
  active: boolean;
  cardId?: string;
  accountId?: string;
  icon?: string;
}
