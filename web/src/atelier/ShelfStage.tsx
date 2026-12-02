import { useState, useRef } from 'react';
import type { ShelfTrend } from './engine/trends';
import { useShelfExperience } from './useShelfExperience';

interface ShelfStageProps {
  trends: readonly ShelfTrend[];
  selectedId: number | null;
  settled: boolean;
  onSelect: (id: number) => void;
}

/** Canvas plein écran : le showroom passe sous les cartes flottantes. */
export function ShelfStage({
  trends,
  selectedId,
  settled,
  onSelect,
}: ShelfStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  useShelfExperience(containerRef, trends, selectedId, onSelect, setHoveredId);
  const empty = settled && trends.length === 0;
  const hovered = trends.find((item) => item.id === hoveredId);

  return (
    <section
      aria-label="Étagère des arômes filtrés"
      className="absolute inset-0 z-0"
    >
      <div ref={containerRef} className="absolute inset-0" />
      {hovered && (
        <p className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 text-center text-[15px] font-medium tracking-[0.01em] text-[#0B1215] lg:left-[calc((100%-min(480px,42vw))/2)]">
          {hovered.name}
        </p>
      )}
      {empty && (
        <p className="pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 text-center text-[13px] text-[#3F3F46] lg:left-[calc((100%-min(480px,42vw))/2)]">
          Aucun arôme ne correspond à ces filtres.
        </p>
      )}
    </section>
  );
}
