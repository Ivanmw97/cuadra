import type { Category } from '@/shared/types/Category';

export const DEFAULT_CATEGORIES: Omit<Category, 'id'>[] = [
  { name: 'Vivienda', type: 'expense', color: 3 },
  { name: 'Comida', type: 'expense', color: 0 },
  { name: 'Transporte', type: 'expense', color: 1 },
  { name: 'Ocio', type: 'expense', color: 2 },
  { name: 'Salud', type: 'expense', color: 6 },
  { name: 'Suscripciones', type: 'expense', color: 5 },
  { name: 'Otros', type: 'expense', color: 4 },
  { name: 'Nómina', type: 'income', color: 0 },
  { name: 'Otros ingresos', type: 'income', color: 1 }
];
