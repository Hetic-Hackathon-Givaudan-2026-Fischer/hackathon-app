/** Gondole de supermarché, en mètres : une travée, cinq facings sur quatre niveaux. */

export const COLS = 5;
export const LEVELS = 4;
export const CAPACITY = COLS * LEVELS;

/**
 * Largeur d'un facing. Un peu plus large que les emballages, pour que la
 * gondole garde de la présence une fois la caméra reculée sur toute sa hauteur.
 */
export const SLOT = 0.3;
/** Largeur utile entre les montants. */
export const BAY = COLS * SLOT;
/** Profondeur d'une tablette ; le fond perforé est en z = 0, l'allée vers +z. */
export const SHELF_DEPTH = 0.64;
/** Les produits de tête s'alignent juste derrière le porte-étiquettes. */
export const FRONT_LINE = SHELF_DEPTH - 0.02;

export const UPRIGHT = 0.04;
export const UPRIGHT_DEPTH = 0.055;
export const PANEL = 0.022;
export const BACK = 0.014;
export const PLINTH = 0.1;
export const SHELF = 0.026;
export const RAIL = 0.038;
export const HEADER = 0.14;

const BASE_TOP = 0.11;
/** Entraxe des tablettes : produits un peu réduits, gondole plus basse. */
const PITCH = 0.305;

/** Échelle globale des emballages (laisse l'entraxe descendre). */
export const PRODUCT_SCALE = 0.9;

/** Dessus de la tablette `level` (0 : tablette basse, sur le socle). */
export function shelfTop(level: number): number {
  return BASE_TOP + level * PITCH;
}

/** Dessous du chapeau, au-dessus de la dernière tablette. */
export const CANOPY = shelfTop(LEVELS);
export const HEIGHT = CANOPY + HEADER;
/** Largeur hors tout, joues comprises. */
export const OUTER_WIDTH = BAY + 2 * (UPRIGHT + PANEL);

export function slotX(col: number): number {
  return (col - (COLS - 1) / 2) * SLOT;
}

/** Lecture : haut gauche d'abord, comme le tableau. */
export function slotOf(index: number): { col: number; level: number } {
  const col = index % COLS;
  const fromTop = Math.floor(index / COLS);
  return { col, level: LEVELS - 1 - fromTop };
}

/**
 * Nombre de produits en profondeur selon l'encombrement du format.
 * Au moins trois rangées pour que la gondole se lise en volume.
 */
export function rowsFor(depth: number): number {
  const usable = SHELF_DEPTH - BACK - 0.06;
  return Math.max(3, Math.min(5, Math.floor(usable / (depth + 0.014))));
}

/** Centre z d'un produit : `row` 0 = tête de gondole (près de l'allée). */
export function productZ(depth: number, row: number, rows: number): number {
  const front = FRONT_LINE - depth / 2;
  const back = BACK + 0.03 + depth / 2;
  if (rows <= 1) return front;
  return front + ((back - front) * row) / (rows - 1);
}

export const FOV = 28;
/** De face : la gondole reste droite par rapport à la caméra. */
export const AZIMUTH = 0;
export const ELEVATION = 0.08;

/** Part de la zone libre (hors cartes) que la largeur peut occuper. */
export const VIEW_FILL = 0.82;
/**
 * Part de la hauteur d'écran réservée à la gondole. En dessous de la largeur :
 * la face avant, plus proche, déborde du plan visé, et il faut de l'air
 * au-dessus du chapeau et sous le socle.
 */
export const VIEW_FILL_Y = 0.74;
/** Largeur CSS max de la colonne de cartes à droite. */
export const PANEL_MAX = 780;
export const PANEL_FRAC = 0.68;

/** Direction cible → caméra (repère monde). */
export const VIEW = {
  x: Math.sin(AZIMUTH) * Math.cos(ELEVATION),
  y: Math.sin(ELEVATION),
  z: Math.cos(AZIMUTH) * Math.cos(ELEVATION),
} as const;
