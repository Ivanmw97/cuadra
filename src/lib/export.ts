import type { Transaction } from '@/shared/types/Transaction';
import type { Category } from '@/shared/types/Category';

const escape = (value: string) => (/[",\n;]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

export function transactionsToCsv(transactions: Transaction[], categories: Category[]): string {
  const name = (id: string) => categories.find(c => c.id === id)?.name ?? 'Sin categoría';
  const rows = transactions.map(t =>
    [
      t.date,
      t.type === 'income' ? 'ingreso' : 'gasto',
      escape(t.description),
      escape(name(t.categoryId)),
      (t.amountCents / 100).toFixed(2)
    ].join(';')
  );
  return ['fecha;tipo;descripcion;categoria;importe', ...rows].join('\n');
}

export function download(filename: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
