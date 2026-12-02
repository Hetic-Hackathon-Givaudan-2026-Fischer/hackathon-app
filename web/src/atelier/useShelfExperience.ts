import { useEffect, useRef, type RefObject } from 'react';
import { ensureBrandFont } from '../brand';
import {
  createShelfExperience,
  type ShelfExperience,
} from './engine/experience';
import type { ShelfTrend } from './engine/trends';

/**
 * Monte l'étagère dans `container` une fois la police chargée (les étiquettes
 * en dépendent) et la libère au démontage, y compris sous StrictMode.
 */
export function useShelfExperience(
  containerRef: RefObject<HTMLElement | null>,
  trends: readonly ShelfTrend[],
  selectedId: number | null,
  onSelect: (id: number) => void,
  onHover: (id: number | null) => void,
): void {
  const experienceRef = useRef<ShelfExperience | null>(null);
  const trendsRef = useRef(trends);
  const selectedRef = useRef(selectedId);
  const onSelectRef = useRef(onSelect);
  const onHoverRef = useRef(onHover);

  useEffect(() => {
    trendsRef.current = trends;
  }, [trends]);

  useEffect(() => {
    selectedRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    onHoverRef.current = onHover;
  }, [onHover]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    void ensureBrandFont().then(() => {
      if (cancelled) return;
      const experience = createShelfExperience(container, {
        onSelect: (id) => onSelectRef.current(id),
        onHover: (id) => onHoverRef.current(id),
      });
      experience.setTrends(trendsRef.current);
      experience.setSelected(selectedRef.current);
      experienceRef.current = experience;
    });
    return () => {
      cancelled = true;
      experienceRef.current?.dispose();
      experienceRef.current = null;
    };
  }, [containerRef]);

  useEffect(() => {
    experienceRef.current?.setTrends(trends);
  }, [trends]);

  useEffect(() => {
    experienceRef.current?.setSelected(selectedId);
  }, [selectedId]);
}
