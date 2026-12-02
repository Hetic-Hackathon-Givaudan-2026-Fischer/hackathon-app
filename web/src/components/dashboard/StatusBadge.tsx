// Statut Data/IA d'un arôme, ou « non calculé » en repli CSV (aucun modèle).

interface Tone {
  bg: string;
  text: string;
}

const NEUTRAL: Tone = {
  bg: 'rgba(255,255,255,0.07)',
  text: 'rgba(255,255,255,0.7)',
};

// Couleurs sémantiques de la charte. Les libellés viennent de Data/IA, en
// français : seul un mot-clé connu colore le badge, sinon il reste neutre
const TONES: ReadonlyArray<[keyword: string, tone: Tone]> = [
  ['buzz', { bg: 'rgba(245,200,108,0.15)', text: '#F5C86C' }],
  ['baisse', { bg: 'rgba(255,143,122,0.15)', text: '#FF8F7A' }],
  ['saisonn', { bg: 'rgba(140,190,255,0.15)', text: '#8CBEFF' }],
  ['hausse', { bg: 'rgba(108,245,200,0.15)', text: '#6CF5C8' }],
  ['durable', { bg: 'rgba(108,245,200,0.15)', text: '#6CF5C8' }],
];

function toneOf(status: string): Tone {
  const lower = status.toLowerCase();
  return TONES.find(([keyword]) => lower.includes(keyword))?.[1] ?? NEUTRAL;
}

export function StatusBadge({ status }: { status: string | null }) {
  if (status === null) {
    return (
      <span
        title="Repli CSV : aucun modèle appliqué"
        className="inline-flex rounded-full border border-dashed border-white/20 px-2 py-0.5 text-[11px] text-white/55"
      >
        Statut non calculé
      </span>
    );
  }
  const tone = toneOf(status);
  return (
    <span
      style={{ backgroundColor: tone.bg, color: tone.text }}
      className="inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium"
    >
      {status}
    </span>
  );
}
