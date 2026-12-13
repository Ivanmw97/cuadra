import { describe, it, expect, vi, afterEach } from 'vitest';
import { addDays, addMonthsKeepingDay, currentMonth, daysInMonth, shiftMonth, toDateKey } from '../../lib/dates';

describe('fechas', () => {
  afterEach(() => vi.useRealTimers());

  it('usa la fecha local y no la UTC', () => {
    expect(toDateKey(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31');
  });

  it('calcula el mes actual', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 15));
    expect(currentMonth()).toBe('2026-01');
  });

  it('desplaza meses cruzando el año', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });

  it('conoce los días de cada mes', () => {
    expect(daysInMonth('2028-02')).toBe(29);
    expect(daysInMonth('2026-02')).toBe(28);
  });

  it('conserva el día original al sumar meses', () => {
    expect(addMonthsKeepingDay('2026-01-31', 1, 31)).toBe('2026-02-28');
    expect(addMonthsKeepingDay('2026-02-28', 1, 31)).toBe('2026-03-31');
  });

  it('suma días', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
  });
});
