import { daysInMonth, shiftMonth } from '@/shared/lib/dates';
import type { Goal } from '@/shared/types/Goal';

const pad = (n: number) => String(n).padStart(2, '0');

export interface Contribution {
  month: string;
  date: string;
  cents: number;
}

export function contributionDate(goal: Goal, month: string): string {
  return `${month}-${pad(Math.min(goal.contribDay && goal.contribDay > 0 ? goal.contribDay : 1, daysInMonth(month)))}`;
}

// Aportaciones fijas que ya tocaban desde el último mes liquidado, sin pasarse del objetivo.
export function dueContributions(goal: Goal, today: string, thisMonth: string): { list: Contribution[]; closedThrough: string | null } {
  const monthly = goal.monthlyCents ?? 0;
  if (monthly <= 0) return { list: [], closedThrough: null };
  let closedThrough: string | null = null;
  let missing = goal.targetCents - goal.savedCents;
  const list: Contribution[] = [];
  let month = shiftMonth(goal.closedThrough ?? shiftMonth(thisMonth, -1), 1);
  while (month <= thisMonth && list.length < 60) {
    const date = contributionDate(goal, month);
    if (date > today) break;
    closedThrough = month;
    const cents = Math.min(monthly, Math.max(missing, 0));
    if (cents > 0) list.push({ month, date, cents });
    missing -= cents;
    month = shiftMonth(month, 1);
  }
  return { list, closedThrough };
}

// Mes en el que se alcanza el objetivo al ritmo de la aportación fija.
export function goalReachedMonth(goal: Goal, thisMonth: string): string | null {
  const monthly = goal.monthlyCents ?? 0;
  const missing = goal.targetCents - goal.savedCents;
  if (monthly <= 0 || missing <= 0) return null;
  return shiftMonth(thisMonth, Math.ceil(missing / monthly));
}
