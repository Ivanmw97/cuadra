export interface Goal {
  id: string;
  name: string;
  targetCents: number;
  savedCents: number;
  color: number;
  monthlyCents?: number;
  contribDay?: number;
  closedThrough?: string;
}
