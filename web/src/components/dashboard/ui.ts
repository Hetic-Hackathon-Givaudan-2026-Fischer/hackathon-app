// Classes Tailwind partagées du dashboard (charte « CRM » Givaudan).

export const CARD =
  'rounded-[8px] border border-[#E5E7EB] bg-white shadow-[0_1px_3px_0_rgba(0,0,0,0.05),0_1px_2px_-1px_rgba(0,0,0,0.05)]';

export const EYEBROW =
  'text-[11px] font-medium tracking-[0.05em] text-[#71717A] uppercase';

export const FIELD =
  'h-9 rounded-[6px] border border-[#E4E4E7] bg-white px-3 text-[13px] text-[#18181B] outline-none focus:border-[#008075] focus:ring-2 focus:ring-[#008075]/20';

export const BUTTON_SECONDARY =
  'inline-flex h-9 cursor-pointer items-center gap-2 rounded-[6px] border border-[#E4E4E7] bg-white px-4 text-[13px] font-medium text-[#3F3F46] transition hover:bg-[#F4F4F5] disabled:cursor-not-allowed disabled:opacity-50';

export const BUTTON_PRIMARY =
  'inline-flex h-9 cursor-pointer items-center gap-2 rounded-[6px] bg-[#008075] px-4 text-[13px] font-medium text-white transition hover:bg-[#006960] disabled:cursor-not-allowed disabled:opacity-60';

/** Niveaux d'action Data/IA : mêmes teintes que `StatusBadge`. */
export const LEVEL_TONES = {
  act: { text: 'text-[#008075]', bg: 'bg-[#E6F2F1]', bar: 'bg-[#008075]' },
  watch: { text: 'text-[#1D4ED8]', bg: 'bg-[#EFF6FF]', bar: 'bg-[#1D4ED8]' },
  caution: { text: 'text-[#B45309]', bg: 'bg-[#FFFBEB]', bar: 'bg-[#C29B38]' },
  decline: { text: 'text-[#B4532F]', bg: 'bg-[#FBEFEB]', bar: 'bg-[#C86D51]' },
  neutral: { text: 'text-[#52525B]', bg: 'bg-[#F4F4F5]', bar: 'bg-[#A1A1AA]' },
} as const;

/** Hausse en vert, baisse en terracotta, sinon neutre. */
export const changeTone = (ratio: number | null | undefined) =>
  !ratio ? 'text-[#52525B]' : ratio > 0 ? 'text-[#047857]' : 'text-[#B4532F]';

/** Verdict de durée d'une hausse (contrat Data/IA v2) : libellé et couleur. */
export const VERDICTS = {
  durable: { label: 'Durable', tone: 'bg-[#ECFDF5] text-[#047857]' },
  uncertain: { label: 'Incertain', tone: 'bg-[#F4F4F5] text-[#3F3F46]' },
  buzz: { label: 'Buzz probable', tone: 'bg-[#FFFBEB] text-[#B45309]' },
} as const;
