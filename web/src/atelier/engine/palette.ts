// Couleurs des familles : l'emballage prend la palette de givaudan.com,
// le contenu (jus, confiture) garde la couleur de l'ingrédient.
import {
  BLUE,
  COPPER,
  FERN,
  FRAME,
  GOLD,
  GREEN,
  MAUVE,
  MENU,
  NIGHT,
  OCHRE,
  OLIVE,
  PLUM,
  ROSE,
  TEAL,
} from '../../brand';
import { seedOf } from '../../engine/scene/shared/random';

const PACK_TONES: Readonly<Record<string, string>> = {
  agrumes: GOLD,
  cocktail: BLUE,
  epice: COPPER,
  fermente: OLIVE,
  floral: MAUVE,
  fruits_a_coque: OCHRE,
  fruits_exotiques: TEAL,
  fruits_frais: FERN,
  fruits_noyau: COPPER,
  fruits_rouges: ROSE,
  fume: FRAME,
  gourmand: PLUM,
  herbace: GREEN,
  the: OLIVE,
  torrefie: NIGHT,
  umami: FRAME,
  vegetal: FERN,
};

const CONTENT_TONES: Readonly<Record<string, string>> = {
  agrumes: '#E9B53A',
  cocktail: '#E0784C',
  epice: '#A2501F',
  fermente: '#B9A14B',
  floral: '#D9A2C2',
  fruits_a_coque: '#B4804C',
  fruits_exotiques: '#E8677A',
  fruits_frais: '#A9C552',
  fruits_noyau: '#EE9A45',
  fruits_rouges: '#B3263E',
  fume: '#5C3B27',
  gourmand: '#6E4027',
  herbace: '#6F9B3D',
  the: '#9DA84C',
  torrefie: '#3C2517',
  umami: '#4B3121',
  vegetal: '#8EB35B',
};

/** Couleur d'emballage ; famille inconnue : une rubrique du menu, stable. */
export function packTone(family: string): string {
  return PACK_TONES[family] ?? MENU[seedOf(family) % MENU.length] ?? COPPER;
}

/** Couleur du produit vu à travers le verre. */
export function contentTone(family: string): string {
  return CONTENT_TONES[family] ?? packTone(family);
}
