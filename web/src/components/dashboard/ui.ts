// Classes partagées de la fiche et de l'assistant : DA sombre du showroom
// (`atelier/glass.ts`) : cartes arrondies, boutons en pilule, accent menthe.

export const CARD = 'rounded-[18px] border border-white/10 bg-[#1C1B20]';

export const EYEBROW =
  'text-[11px] font-bold tracking-[0.14em] text-white/55 uppercase';

export const FIELD =
  'h-9 rounded-[14px] border border-white/10 bg-white/[0.05] px-3 text-[13px] text-white outline-none focus:border-[#6CF5C8] focus:ring-2 focus:ring-[#6CF5C8]/20';

export const BUTTON_SECONDARY =
  'inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-4 text-[13px] font-semibold text-white/85 transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50';

export const BUTTON_PRIMARY =
  'inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-[#6CF5C8] px-4 text-[13px] font-bold text-[#111] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60';

/** Niveaux d'action Data/IA : mêmes teintes que `StatusBadge`. */
export const LEVEL_TONES = {
  act: { text: 'text-[#6CF5C8]', bg: 'bg-[#6CF5C8]/15', bar: 'bg-[#6CF5C8]' },
  watch: { text: 'text-[#8CBEFF]', bg: 'bg-[#8CBEFF]/15', bar: 'bg-[#8CBEFF]' },
  caution: {
    text: 'text-[#F5C86C]',
    bg: 'bg-[#F5C86C]/15',
    bar: 'bg-[#F5C86C]',
  },
  decline: {
    text: 'text-[#FF8F7A]',
    bg: 'bg-[#FF8F7A]/15',
    bar: 'bg-[#FF8F7A]',
  },
  neutral: {
    text: 'text-white/70',
    bg: 'bg-white/[0.07]',
    bar: 'bg-[#A1A1AA]',
  },
} as const;

/** Hausse en vert, baisse en terracotta, sinon neutre. */
export const changeTone = (ratio: number | null | undefined) =>
  !ratio ? 'text-white/70' : ratio > 0 ? 'text-[#6CF5C8]' : 'text-[#FF8F7A]';

/** Verdict de durée d'une hausse (contrat Data/IA v2) : libellé et couleur. */
export const VERDICTS = {
  durable: { label: 'Durable', tone: 'bg-[#6CF5C8]/15 text-[#6CF5C8]' },
  uncertain: { label: 'Incertain', tone: 'bg-white/[0.07] text-white/80' },
  buzz: { label: 'Buzz probable', tone: 'bg-[#F5C86C]/15 text-[#F5C86C]' },
} as const;
