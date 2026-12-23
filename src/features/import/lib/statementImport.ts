// Lectura de extractos bancarios (CSV y Norma 43) y ayudas para categorizar lo importado.
import type { Category } from '@/shared/types/Category';
import type { CategoryRule } from '@/shared/types/CategoryRule';
import type { Transaction } from '@/shared/types/Transaction';

export interface ImportedRow {
  date: string;
  // Con signo: negativo es gasto.
  amountCents: number;
  description: string;
}

const BOM = String.fromCharCode(0xfeff);
const stripBom = (text: string) => (text.startsWith(BOM) ? text.slice(1) : text);

export function normalizeText(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function parseCsv(text: string): string[][] {
  const source = stripBom(text);
  const firstLine = source.split(/\r?\n/, 1)[0] ?? '';
  const counts = [';', ',', '\t'].map(d => [d, firstLine.split(d).length - 1] as const);
  const delimiter = counts.sort((a, b) => b[1] - a[1])[0][0];

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some(c => c.trim())) rows.push(row.map(c => c.trim()));
      row = [];
      cell = '';
    } else cell += char;
  }
  row.push(cell);
  if (row.some(c => c.trim())) rows.push(row.map(c => c.trim()));
  return rows;
}

export function parseAmount(text: string): number | null {
  let value = text.replace(/[€$£\s]|EUR/gi, '').replace('−', '-');
  if (!value) return null;
  let negative = false;
  if (value.startsWith('(') && value.endsWith(')')) {
    negative = true;
    value = value.slice(1, -1);
  }
  if (value.endsWith('-')) {
    negative = true;
    value = value.slice(0, -1);
  }
  if (value.startsWith('-')) {
    negative = !negative;
    value = value.slice(1);
  } else if (value.startsWith('+')) value = value.slice(1);
  if (!/^[\d.,]+$/.test(value)) return null;

  const lastComma = value.lastIndexOf(',');
  const lastDot = value.lastIndexOf('.');
  let decimalAt = Math.max(lastComma, lastDot);
  const separators = (value.match(/[.,]/g) ?? []).length;
  // Un único separador con tres cifras detrás es de miles ("1.234"), no decimal.
  if (separators === 1 && value.length - decimalAt - 1 === 3) decimalAt = -1;
  const integer = (decimalAt === -1 ? value : value.slice(0, decimalAt)).replace(/[.,]/g, '');
  const fraction = decimalAt === -1 ? '' : value.slice(decimalAt + 1);
  if (fraction.length > 2 || !/^\d*$/.test(integer) || !/^\d*$/.test(fraction)) return null;
  const cents = Number(integer || '0') * 100 + Number(fraction.padEnd(2, '0') || '0');
  return negative ? -cents : cents;
}

export function parseDate(text: string): string | null {
  const value = text.trim().split(/[ T]/)[0];
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(value);
  let y: number, mo: number, d: number;
  if (m) [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(value))) {
    [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (y < 100) y += 2000;
  } else return null;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export interface CsvMapping {
  date: number;
  description: number;
  // O bien una columna de importe con signo, o dos separadas de cargo y abono.
  amount: number;
  debit: number;
  credit: number;
}

export function guessMapping(headers: string[]): CsvMapping {
  const find = (...words: string[]) => headers.findIndex(h => words.some(w => normalizeText(h).includes(w)));
  const amount = find('importe', 'amount', 'cantidad');
  return {
    date: find('fecha operacion', 'fecha', 'date'),
    description: find('concepto', 'descripcion', 'description', 'detalle', 'movimiento'),
    amount,
    debit: amount === -1 ? find('cargo', 'debe', 'debit') : -1,
    credit: amount === -1 ? find('abono', 'haber', 'credit') : -1
  };
}

export function csvToRows(rows: string[][], mapping: CsvMapping): ImportedRow[] {
  const result: ImportedRow[] = [];
  for (const row of rows) {
    const date = mapping.date >= 0 ? parseDate(row[mapping.date] ?? '') : null;
    let amount: number | null = null;
    if (mapping.amount >= 0) amount = parseAmount(row[mapping.amount] ?? '');
    else {
      const debit = mapping.debit >= 0 ? parseAmount(row[mapping.debit] ?? '') : null;
      const credit = mapping.credit >= 0 ? parseAmount(row[mapping.credit] ?? '') : null;
      if (debit) amount = -Math.abs(debit);
      else if (credit) amount = Math.abs(credit);
    }
    if (!date || !amount) continue;
    result.push({ date, amountCents: amount, description: (mapping.description >= 0 ? row[mapping.description] : '')?.trim() || 'Movimiento' });
  }
  return result;
}

export function looksLikeN43(text: string) {
  return /^11\d{4}/.test(stripBom(text).trimStart());
}

// Cuaderno 43: registros de 80 caracteres; el 22 es el apunte y los 23 su concepto ampliado.
export function parseN43(text: string): ImportedRow[] {
  const rows: ImportedRow[] = [];
  let current: (ImportedRow & { extra: string[] }) | null = null;
  const flush = () => {
    if (!current) return;
    const detail = current.extra.join(' ').replace(/\s+/g, ' ').trim();
    rows.push({ date: current.date, amountCents: current.amountCents, description: detail || current.description });
    current = null;
  };

  for (const line of stripBom(text).split(/\r?\n/)) {
    const code = line.slice(0, 2);
    if (code === '22') {
      flush();
      const raw = line.slice(10, 16);
      const date = /^\d{6}$/.test(raw) ? `20${raw.slice(0, 2)}-${raw.slice(2, 4)}-${raw.slice(4, 6)}` : null;
      const cents = Number(line.slice(28, 42));
      if (!date || !Number.isFinite(cents) || cents === 0) continue;
      const sign = line.slice(27, 28) === '1' ? -1 : 1;
      current = { date, amountCents: sign * cents, description: line.slice(52, 80).trim() || 'Movimiento', extra: [] };
    } else if (code === '23' && current) {
      current.extra.push(line.slice(4, 80).trim());
    } else if (code !== '23') {
      flush();
    }
  }
  flush();
  return rows;
}

// El patrón sugerido es la primera palabra reconocible (sin cifras ni palabras de relleno): generaliza mejor que la descripción entera.
export function suggestPattern(description: string) {
  const words = normalizeText(description)
    .replace(/[^a-z\s]/g, ' ')
    .split(' ')
    .filter(w => w.length > 2 && !['compra', 'pago', 'tarjeta', 'recibo', 'transferencia', 'bizum', 'con', 'los', 'las', 'del', 'por'].includes(w));
  return words[0] ?? '';
}

export function categoryFor(description: string, type: 'expense' | 'income', rules: CategoryRule[], categories: Category[], history: Transaction[]) {
  const text = normalizeText(description);
  const rule = [...rules].sort((a, b) => b.pattern.length - a.pattern.length).find(r => r.pattern && text.includes(normalizeText(r.pattern)) && categories.find(c => c.id === r.categoryId)?.type === type);
  if (rule) return rule.categoryId;
  const seen = history.find(t => t.type === type && normalizeText(t.description) === text);
  return seen?.categoryId ?? '';
}

export function isDuplicate(row: ImportedRow, existing: Transaction[]) {
  const text = normalizeText(row.description);
  return existing.some(t => t.date === row.date && t.amountCents === Math.abs(row.amountCents) && t.type === (row.amountCents < 0 ? 'expense' : 'income') && (normalizeText(t.description) === text || !t.recurringId));
}
