import { useEffect, useRef } from 'react';
import { ensureBrandFont } from '../brand';
import {
  createShowcaseExperience,
  type ShowcaseExperience,
} from './engine/experience';
import type { ShelfTrend } from './engine/trends';

interface ProductStageProps {
  trend: ShelfTrend | null;
  direction: 1 | -1;
}

/**
 * Canvas de la vitrine : monté une fois la police chargée (les impressions en
 * dépendent), libéré au démontage, y compris sous StrictMode.
 */
export function ProductStage({ trend, direction }: ProductStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const experienceRef = useRef<ShowcaseExperience | null>(null);
  const latest = useRef({ trend, direction });

  useEffect(() => {
    latest.current = { trend, direction };
    experienceRef.current?.show(trend, direction);
  }, [trend, direction]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    void ensureBrandFont().then(() => {
      if (cancelled) return;
      const experience = createShowcaseExperience(container);
      experience.show(latest.current.trend, latest.current.direction);
      experienceRef.current = experience;
    });
    return () => {
      cancelled = true;
      experienceRef.current?.dispose();
      experienceRef.current = null;
    };
  }, []);

  return (
    <div ref={containerRef} aria-hidden="true" className="absolute inset-0" />
  );
}
