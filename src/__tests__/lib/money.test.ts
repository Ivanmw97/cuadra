import { describe, it, expect } from 'vitest';
import { formatMoney, formatSigned, parseMoney } from '../../lib/money';

describe('dinero', () => {
  it('formatea en euros con separador de miles', () => {
    expect(formatMoney(123456).replace(/\s/g, ' ')).toBe('1.234,56 €');
  });

  it('formatea con signo', () => {
    expect(formatSigned(500)).toContain('+');
    expect(formatSigned(-500)).toContain('−');
    expect(formatSigned(0)).not.toMatch(/[+−]/);
  });

  it('interpreta importes escritos a la española o con punto', () => {
    expect(parseMoney('12,5')).toBe(1250);
    expect(parseMoney('1.234,56')).toBe(123456);
    expect(parseMoney('7.25')).toBe(725);
    expect(parseMoney('abc')).toBeNull();
    expect(parseMoney('')).toBeNull();
    expect(parseMoney('1,234')).toBeNull();
  });
});
