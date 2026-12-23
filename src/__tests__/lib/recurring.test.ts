import { describe, it, expect } from 'vitest';
import { dueOccurrences, nextOccurrence } from '../../lib/recurring';
import type { RecurringRule } from '@/shared/types/Recurring';

const rule = (nextDate: string, frequency: RecurringRule['frequency']): RecurringRule => ({
  id: 'r', type: 'expense', description: 'x', categoryId: 'c', amountCents: 100, frequency, nextDate, active: true
});

describe('recurrentes', () => {
  it('avanza según la frecuencia', () => {
    expect(nextOccurrence('2026-12-01', 'weekly', 1)).toBe('2026-12-08');
    expect(nextOccurrence('2026-12-01', 'monthly', 1)).toBe('2027-01-01');
    expect(nextOccurrence('2026-12-01', 'yearly', 1)).toBe('2027-12-01');
  });

  it('un cobro del día 31 vuelve al 31 tras un mes corto', () => {
    const { dates, nextDate } = dueOccurrences(rule('2026-01-31', 'monthly'), '2026-03-31');
    expect(dates).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
    expect(nextDate).toBe('2026-04-30');
  });

  it('no genera nada si aún no toca', () => {
    expect(dueOccurrences(rule('2027-01-01', 'monthly'), '2026-12-20').dates).toEqual([]);
  });
});
