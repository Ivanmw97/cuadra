export interface Goal {
  id: string;
  name: string;
  targetCents: number;
  savedCents: number;
  color: number;
  monthlyCents?: number;
  contribDay?: number;
  closedThrough?: string;
  // Portada de la meta: diseño (lib/cardSkins.ts) e icono (lib/icons.ts).
  skin?: string;
  icon?: string;
}
