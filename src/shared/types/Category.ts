import type { TransactionType } from './Transaction';

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  // Índice en la paleta --cat-N definida en main.css.
  color: number;
  // Id del icono (lib/icons.ts); sin él se deduce del nombre.
  icon?: string;
}
