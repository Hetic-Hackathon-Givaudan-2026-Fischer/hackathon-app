// DA du showroom : cartes sombres arrondies, pilules, accent menthe néon.
import type { ActionLevel } from '../api/types';

export const MINT = '#6CF5C8';

/** Fond de page : nuit violette en haut, sol gris clair sous le produit. */
export const BACKDROP =
  'bg-[linear-gradient(180deg,#120D16_0%,#2B2531_42%,#B9B8BE_68%,#ECECEE_100%)]';

export const CARD =
  'rounded-[22px] border border-white/10 bg-[#1C1B20]/88 p-5 text-white backdrop-blur-xl';

export const CARD_TITLE =
  'text-[12px] font-bold tracking-[0.14em] text-white/55 uppercase';

/** Rangée « statistique » : pilule sombre, libellé à gauche, valeur à droite. */
export const PILL =
  'relative flex items-center justify-between gap-3 overflow-hidden rounded-full bg-[#2E2D33] px-4 py-2.5';

export const ROUND_BUTTON =
  'flex size-14 cursor-pointer items-center justify-center rounded-full bg-[#1C1B20]/85 text-white shadow-[0_10px_30px_rgba(0,0,0,0.35)] backdrop-blur transition hover:bg-[#1C1B20] focus-visible:outline-2 focus-visible:outline-[#6CF5C8]';

/** Couleur de chaque niveau d'action sur fond sombre. */
export const LEVEL_COLORS: Readonly<Record<ActionLevel, string>> = {
  act: MINT,
  watch: '#8CBEFF',
  caution: '#F5C86C',
  decline: '#FF8F7A',
  neutral: '#A1A1AA',
};

// Fiche complète (TrendSheet, charte claire) : opaque, son texte sombre est
// porté ici car le showroom n'en fixe pas.
export const SHEET =
  'flex h-full min-h-0 flex-col overflow-hidden rounded-[22px] bg-white text-[#18181B] shadow-[0_18px_50px_rgba(0,0,0,0.35)]';
