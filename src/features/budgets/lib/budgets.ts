export type BudgetTone = 'good' | 'warn' | 'bad';

export interface BudgetStatus {
  percent: number;
  tone: BudgetTone;
  label: string;
  remainingCents: number;
}

export const ALERT_THRESHOLD = 80;

export function budgetStatus(spentCents: number, limitCents: number): BudgetStatus {
  const percent = limitCents > 0 ? Math.round((spentCents / limitCents) * 100) : 0;
  const remainingCents = limitCents - spentCents;
  if (spentCents > limitCents) return { percent, tone: 'bad', label: 'Superado', remainingCents };
  if (percent >= ALERT_THRESHOLD) return { percent, tone: 'warn', label: 'Casi al límite', remainingCents };
  return { percent, tone: 'good', label: 'En rango', remainingCents };
}
