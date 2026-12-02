// Calques React posés sur le canvas : vue d'ensemble (titre, survol) et focus
// (flèches, retour, cartes de l'arôme).
import type { ReactNode } from 'react';
import { FOCUS_PANEL } from './engine/experience';
import { LEVEL_COLORS, ROUND_BUTTON } from './glass';
import { LEVEL_LABELS, type Showcase } from './lineup';
import type { GeoCode } from '../api/types';
import { OpportunityPanel } from './OpportunityPanel';

/** Même largeur que celle réservée par le moteur pour les cartes. */
const PANEL = `min(${FOCUS_PANEL.max}px, ${FOCUS_PANEL.frac * 100}%)`;
const CHEVRON = { previous: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7' } as const;

interface OverviewOverlayProps {
  hovered: Showcase | undefined;
  /** Chargement, erreur ou étagère vide. */
  status: ReactNode;
}

export function OverviewOverlay({ hovered, status }: OverviewOverlayProps) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col p-4 text-white">
      <div className="pointer-events-auto mt-auto self-center">{status}</div>
      {hovered && (
        <p className="mt-auto flex items-center gap-2 self-center rounded-full bg-[#1C1B20]/85 px-4 py-2 text-[14px] font-semibold backdrop-blur">
          <span
            className="size-2.5 rounded-full"
            style={{ background: LEVEL_COLORS[hovered.level] }}
          />
          {hovered.name}
          <span className="text-white/50">· {LEVEL_LABELS[hovered.level]}</span>
        </p>
      )}
    </div>
  );
}

interface FocusOverlayProps {
  showcase: Showcase;
  geo: GeoCode;
  position: string;
  onPrevious: () => void;
  onNext: () => void;
  onBack: () => void;
  onOpenSheet: () => void;
}

export function FocusOverlay(props: FocusOverlayProps) {
  return (
    <>
      {/* Clic hors du produit et des cartes (haut, bas, côtés) : retour à l'étagère */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={props.onBack}
        className="absolute inset-0 cursor-zoom-out"
      />
      <div
        className="pointer-events-none absolute inset-y-0 left-0"
        style={{ right: `calc(${PANEL} + ${FOCUS_PANEL.gap}px)` }}
      >
        <button
          type="button"
          onClick={props.onBack}
          className="pointer-events-auto absolute top-2 left-2 flex cursor-pointer items-center gap-2 rounded-full bg-[#1C1B20]/85 py-2.5 pr-5 pl-3 text-[13px] font-bold tracking-[0.06em] text-white uppercase backdrop-blur transition hover:text-[#6CF5C8]"
        >
          <Chevron path={CHEVRON.previous} className="size-5" /> Retour à
          l'étagère
        </button>
        {/* Zone du produit : un clic dessus ne quitte pas */}
        <div className="pointer-events-auto absolute inset-x-[22%] inset-y-[18%]" />
        <div className="absolute inset-x-2 top-1/2 flex -translate-y-1/2 justify-between">
          <Arrow
            label="Arôme précédent"
            path={CHEVRON.previous}
            onClick={props.onPrevious}
          />
          <Arrow
            label="Arôme suivant"
            path={CHEVRON.next}
            onClick={props.onNext}
          />
        </div>
      </div>
      <main
        className="absolute top-1/2 right-0 z-10 max-h-full -translate-y-1/2 overflow-y-auto"
        style={{ width: PANEL }}
      >
        <OpportunityPanel
          key={`${props.showcase.id}/${props.geo}`}
          showcase={props.showcase}
          geo={props.geo}
          position={props.position}
          onOpenSheet={props.onOpenSheet}
        />
      </main>
    </>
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
      <Chevron path={path} className="size-7" />
    </button>
  );
}

function Chevron({ path, className }: { path: string; className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}
