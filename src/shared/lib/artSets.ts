import { CARD_SKINS, type CardSkin } from './cardSkins';
import { GOAL_COVERS, LOAN_BANNERS, SPACE_COVERS, type ArtSet } from './covers';

export type { ArtSet };

// Cada parte de la app tiene su propio conjunto de diseños; no se comparten entre ellas.
export const ART_SETS: Record<ArtSet, CardSkin[]> = {
  card: CARD_SKINS,
  loan: LOAN_BANNERS,
  goal: GOAL_COVERS,
  space: SPACE_COVERS
};

export const artOf = (set: ArtSet, id?: string) => ART_SETS[set].find(s => s.id === id) ?? ART_SETS[set][0];

// Diseño estable según una clave, para lo que aún no eligió ninguno.
export const artByKey = (set: ArtSet, key: string) => {
  const list = ART_SETS[set];
  return list[[...key].reduce((sum, char) => sum + char.charCodeAt(0), 0) % list.length].id;
};
