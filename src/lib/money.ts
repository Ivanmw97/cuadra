// es-ES omite el separador de miles en cifras de 4 dígitos salvo con 'always'.
const formatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  useGrouping: 'always' as unknown as boolean
});

export function formatMoney(cents: number): string {
  return formatter.format(cents / 100);
}

// El menos tipográfico (U+2212) se lee mejor que el guion junto a cifras.
export function formatSigned(cents: number): string {
  if (cents === 0) return formatMoney(0);
  return `${cents > 0 ? '+' : '−'}${formatMoney(Math.abs(cents))}`;
}

export function parseMoney(text: string): number | null {
  const cleaned = text.replace(/[\s€]/g, '');
  if (!cleaned) return null;
  const normalized = cleaned.includes(',') ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(parseFloat(normalized) * 100);
}

// Como parseMoney, pero admite un saldo negativo.
export function parseSignedMoney(text: string): number | null {
  const trimmed = text.trim();
  const negative = /^[-−]/.test(trimmed);
  const value = parseMoney(negative ? trimmed.slice(1) : trimmed);
  return value === null ? null : negative ? -value : value;
}
