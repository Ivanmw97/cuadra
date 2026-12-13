import type { Frequency, RecurringRule } from '../types/Recurring';
import { addDays, addMonthsKeepingDay } from './dates';

// Para los cobros mensuales y anuales se conserva el día original (31 → 28/29/30 en meses cortos).
export function nextOccurrence(date: string, frequency: Frequency, anchorDay: number): string {
  if (frequency === 'weekly') return addDays(date, 7);
  return addMonthsKeepingDay(date, frequency === 'monthly' ? 1 : 12, anchorDay);
}

const MAX_CATCH_UP = 120;

export interface DueResult {
  dates: string[];
  nextDate: string;
}

export function dueOccurrences(rule: RecurringRule, today: string): DueResult {
  const anchorDay = Number(rule.nextDate.slice(8, 10));
  const dates: string[] = [];
  let next = rule.nextDate;
  while (next <= today && dates.length < MAX_CATCH_UP) {
    dates.push(next);
    next = nextOccurrence(next, rule.frequency, anchorDay);
  }
  return { dates, nextDate: next };
}
