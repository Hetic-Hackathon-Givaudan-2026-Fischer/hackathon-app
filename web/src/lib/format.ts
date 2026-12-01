// Mise en forme des valeurs de l'API pour l'affichage (fr-FR), partagée par les vues.
import type {
  AnalysisConfidence,
  AnalysisStatus,
  GeoCode,
  Origin,
  SegmentCode,
} from '../api/types';

const LOCALE = 'fr-FR';
const compact = new Intl.NumberFormat(LOCALE, {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const decimal = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
const signed = new Intl.NumberFormat(LOCALE, {
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const percent = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  maximumFractionDigits: 1,
});
const signedPercent = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero',
});
const longDate = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium' });
const monthYear = new Intl.DateTimeFormat(LOCALE, {
  month: 'short',
  year: 'numeric',
});

/** Origine des données servies (ADR 0008) : un seul libellé partout. */
export const ORIGIN_LABELS: Readonly<Record<Origin, string>> = {
  data_ai: 'API Data/IA',
  csv_fallback: 'CSV de repli, sans modèle',
  cache: 'Cache pré-calculé de Data/IA',
};

/** Dynamique calculée par Data/IA (`analysis.status`). */
export const ANALYSIS_STATUS_LABELS: Readonly<Record<AnalysisStatus, string>> =
  {
    exploding: 'Explosion',
    emerging: 'Émergente',
    growing: 'En croissance',
    seasonal: 'Saisonnière',
    stable: 'Stable',
    declining: 'En déclin',
    insufficient_data: 'Données insuffisantes',
  };

export const CONFIDENCE_LABELS: Readonly<Record<AnalysisConfidence, string>> = {
  high: 'Haute',
  medium: 'Moyenne',
  low: 'Faible',
};

/** Texte affiché à la place d'une valeur absente : jamais de cellule vide. */
export const MISSING = '—';

export function formatCount(value: number): string {
  return compact.format(value);
}

/** Selon l'unité que porte la clé : `_pct`, `_relative`, `part_`, compte… */
export function formatIndicator(key: string, value: number | null | undefined) {
  if (value === null || value === undefined) return MISSING;
  if (key.endsWith('_pct')) return `${signed.format(value)} %`;
  if (key.endsWith('_relative')) return `${signed.format(value)} pts`;
  if (key.startsWith('part_')) return percent.format(value);
  if (Number.isInteger(value)) return compact.format(value);
  return decimal.format(value);
}

/** Part de 0 à 1 (métriques de qualité). */
export function formatShare(value: number): string {
  return percent.format(value);
}

// Libellés des familles de l'API (identifiants sans accents)
const FAMILY_LABELS: Readonly<Record<string, string>> = {
  epice: 'Épice',
  fermente: 'Fermenté',
  fruits_a_coque: 'Fruits à coque',
  fruits_noyau: 'Fruits à noyau',
  fume: 'Fumé',
  herbace: 'Herbacé',
  the: 'Thé',
  torrefie: 'Torréfié',
  vegetal: 'Végétal',
};

/** `fruits_a_coque` → « Fruits à coque » ; famille inconnue : identifiant lisible. */
export function familyLabel(family: string): string {
  const known = FAMILY_LABELS[family];
  if (known) return known;
  const text = family.replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const DAY_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `2026-11-12` en date locale (`new Date` le lirait en UTC : la veille à l'ouest). */
function parseDate(iso: string): Date {
  const day = DAY_ONLY.exec(iso);
  if (!day) return new Date(iso);
  return new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]));
}

/** Date ISO (`2026-11-12` ou date-heure) → « 12 nov. 2026 ». */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return MISSING;
  const date = parseDate(iso);
  return Number.isNaN(date.getTime()) ? iso : longDate.format(date);
}

/** Mois `2026-10` → « oct. 2026 ». */
export function formatMonth(month: string): string {
  const [year, index] = month.split('-').map(Number);
  if (!year || !index) return month;
  return monthYear.format(new Date(year, index - 1));
}

/** Évolution en ratio (0.12) → « +12 % ». */
export function formatChange(ratio: number | null | undefined): string {
  return ratio === null || ratio === undefined
    ? MISSING
    : signedPercent.format(ratio);
}

/** Pays suivis par les prévisions Data/IA, dans l'ordre du sélecteur. */
export const GEO_LABELS: Readonly<Record<GeoCode, string>> = {
  WORLD: 'Monde',
  FR: 'France',
  GB: 'Royaume-Uni',
  DE: 'Allemagne',
  ES: 'Espagne',
  IT: 'Italie',
  CH: 'Suisse',
  US: 'États-Unis',
  CA: 'Canada',
  BR: 'Brésil',
  MX: 'Mexique',
  JP: 'Japon',
  KR: 'Corée du Sud',
  IN: 'Inde',
  TH: 'Thaïlande',
  AU: 'Australie',
};

/** Pays d'un code libre (`leader_geo` du radar) : le code s'il est inconnu. */
export const geoLabel = (geo: string): string =>
  GEO_LABELS[geo as GeoCode] ?? geo;

export const SEGMENT_LABELS: Readonly<Record<SegmentCode, string>> = {
  boissons: 'Boissons',
  laitier: 'Laitier et glaces',
  sucre: 'Sucré',
  sale: 'Salé',
  nutrition: 'Nutrition',
};
