const pad = (n: number) => String(n).padStart(2, '0');

// toISOString() devuelve UTC y cambia el día cerca de medianoche; las fechas de la app son locales.
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function today(): string {
  return toDateKey(new Date());
}

export function currentMonth(): string {
  return today().slice(0, 7);
}

export function monthOf(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(year, m - 1 + delta, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

export function daysInMonth(month: string): number {
  const [year, m] = month.split('-').map(Number);
  return new Date(year, m, 0).getDate();
}

export function addMonthsKeepingDay(dateKey: string, months: number, day = Number(dateKey.slice(8, 10))): string {
  const month = shiftMonth(dateKey.slice(0, 7), months);
  return `${month}-${pad(Math.min(day, daysInMonth(month)))}`;
}

export function addDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return toDateKey(new Date(y, m - 1, d + days));
}

function fromKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function monthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  const name = new Date(year, m - 1, 1).toLocaleDateString('es-ES', { month: 'long' });
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
}

export function shortDate(dateKey: string): string {
  return fromKey(dateKey).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }).replace('.', '');
}

export function daysBetween(from: string, to: string): number {
  return Math.round((fromKey(to).getTime() - fromKey(from).getTime()) / 86_400_000);
}
