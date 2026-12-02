// Flèches rondes sombres de la DA, de part et d'autre du produit.
import { ROUND_BUTTON } from './glass';

const CHEVRON = { previous: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7' } as const;

interface StageArrowsProps {
  onPrevious: () => void;
  onNext: () => void;
}

/** Précédent / suivant de part et d'autre du produit (aussi ← → au clavier). */
export function StageArrows({ onPrevious, onNext }: StageArrowsProps) {
  return (
    <div className="pointer-events-none absolute inset-x-2 top-1/2 flex -translate-y-1/2 justify-between">
      <Arrow
        label="Arôme précédent"
        path={CHEVRON.previous}
        onClick={onPrevious}
      />
      <Arrow label="Arôme suivant" path={CHEVRON.next} onClick={onNext} />
    </div>
  );
}

function Arrow({
  label,
  path,
  onClick,
}: {
  label: string;
  path: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`${ROUND_BUTTON} pointer-events-auto hover:text-[#6CF5C8]`}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    </button>
  );
}
