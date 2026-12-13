export interface CategoryRule {
  id: string;
  // Texto que debe aparecer en la descripción del movimiento (sin tildes ni mayúsculas).
  pattern: string;
  categoryId: string;
}
