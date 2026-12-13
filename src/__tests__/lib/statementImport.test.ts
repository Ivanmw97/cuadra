import { describe, expect, it } from 'vitest';
import { csvToRows, guessMapping, isDuplicate, looksLikeN43, parseAmount, parseCsv, parseDate, parseN43, suggestPattern } from '../../lib/statementImport';

describe('importación de extractos', () => {
  it('interpreta importes en formato español y anglosajón', () => {
    expect(parseAmount('1.234,56')).toBe(123456);
    expect(parseAmount('-12,5')).toBe(-1250);
    expect(parseAmount('1234.56')).toBe(123456);
    expect(parseAmount('1.234')).toBe(123400);
    expect(parseAmount('12,50-')).toBe(-1250);
    expect(parseAmount('abc')).toBeNull();
  });

  it('interpreta fechas con distintos formatos', () => {
    expect(parseDate('05/03/2026')).toBe('2026-03-05');
    expect(parseDate('2026-03-05')).toBe('2026-03-05');
    expect(parseDate('5-3-26')).toBe('2026-03-05');
    expect(parseDate('31/13/2026')).toBeNull();
  });

  it('lee un CSV con punto y coma, comillas y cargo/abono', () => {
    const csv = 'Fecha;Concepto;Cargo;Abono\n01/12/2026;"COMPRA ""MERCADONA"" 123";45,60;\n02/12/2026;NOMINA;;1.500,00\n';
    const rows = parseCsv(csv);
    const mapping = guessMapping(rows[0]);
    const result = csvToRows(rows.slice(1), mapping);
    expect(result).toEqual([
      { date: '2026-12-01', amountCents: -4560, description: 'COMPRA "MERCADONA" 123' },
      { date: '2026-12-02', amountCents: 150000, description: 'NOMINA' }
    ]);
  });

  it('lee la Norma 43 con su concepto ampliado', () => {
    const header = '11' + '2100'.padEnd(78, '0');
    const line22 = '22' + '    ' + '0001' + '261201' + '261201' + '01' + '001' + '1' + '00000000004560' + ' '.repeat(38);
    const line23 = '2301' + 'COMPRA MERCADONA VALENCIA'.padEnd(76, ' ');
    const credit = '22' + '    ' + '0001' + '261202' + '261202' + '01' + '001' + '2' + '00000000150000' + ' '.repeat(38);
    const text = [header, line22, line23, credit, '33' + '0'.repeat(78)].join('\n');
    expect(looksLikeN43(text)).toBe(true);
    expect(parseN43(text)).toEqual([
      { date: '2026-12-01', amountCents: -4560, description: 'COMPRA MERCADONA VALENCIA' },
      { date: '2026-12-02', amountCents: 150000, description: 'Movimiento' }
    ]);
  });

  it('sugiere un patrón sin ruido y detecta duplicados', () => {
    expect(suggestPattern('COMPRA TARJETA MERCADONA 0123 VALENCIA')).toBe('mercadona');
    const existing = [{ id: '1', type: 'expense' as const, description: 'Mercadona', categoryId: 'c', amountCents: 4560, date: '2026-12-01' }];
    expect(isDuplicate({ date: '2026-12-01', amountCents: -4560, description: 'MERCADONA' }, existing)).toBe(true);
    expect(isDuplicate({ date: '2026-12-02', amountCents: -4560, description: 'MERCADONA' }, existing)).toBe(false);
  });
});
