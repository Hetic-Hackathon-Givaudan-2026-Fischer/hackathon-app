import { useEffect, useRef } from 'react';
import { ensureBrandFont } from '../brand';
import {
  createShowroomExperience,
  type ShowroomExperience,
} from './engine/experience';
import type { ShelfTrend } from './engine/trends';

interface ShowroomStageProps {
  shelf: readonly ShelfTrend[];
  /** `null` : vue d'ensemble de l'étagère. */
  focused: ShelfTrend | null;
  direction: 1 | -1;
  onPick: (id: number) => void;
  onHover: (id: number | null) => void;
}

/**
 * Canvas du showroom : monté une fois la police chargée (les impressions en
 * dépendent), libéré au démontage, y compris sous StrictMode.
 */
export function ShowroomStage(props: ShowroomStageProps) {
  const { shelf, focused, direction } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const experienceRef = useRef<ShowroomExperience | null>(null);
  const latest = useRef(props);

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    experienceRef.current?.setShelf(shelf);
  }, [shelf]);

  useEffect(() => {
    experienceRef.current?.focus(focused, direction);
  }, [focused, direction]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    void ensureBrandFont().then(() => {
      if (cancelled) return;
      const experience = createShowroomExperience(container, {
        onPick: (id) => latest.current.onPick(id),
        onHover: (id) => latest.current.onHover(id),
      });
      experience.setShelf(latest.current.shelf);
      experience.focus(latest.current.focused, latest.current.direction);
      experienceRef.current = experience;
    });
    return () => {
      cancelled = true;
      experienceRef.current?.dispose();
      experienceRef.current = null;
    };
  }, []);

  return <div ref={containerRef} className="absolute inset-0" />;
}
