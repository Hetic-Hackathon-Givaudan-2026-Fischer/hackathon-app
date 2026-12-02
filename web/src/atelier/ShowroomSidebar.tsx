import type { ReactNode } from 'react';
import type { ActionLevel, GeoCode, ProductTypeRead } from '../api/types';
import { GEO_LABELS } from '../lib/format';
import { LEVEL_COLORS } from './glass';
import { LEVEL_LABELS, type LevelFilter } from './lineup';

interface ShowroomSidebarProps {
  geo: GeoCode;
  onGeo: (geo: GeoCode) => void;
  /** Arômes par niveau, une fois le type de produit appliqué (ordre de l'API). */
  counts: ReadonlyMap<ActionLevel, number>;
  level: LevelFilter;
  onLevel: (level: LevelFilter) => void;
  productTypes: readonly ProductTypeRead[];
  productType: string | null;
  onProductType: (code: string | null) => void;
  onAssistant: () => void;
}

/** Colonne sombre : pays, catégories (niveaux d'action), types de produits, assistant. */
export function ShowroomSidebar(props: ShowroomSidebarProps) {
  const total = [...props.counts.values()].reduce((sum, n) => sum + n, 0);
  return (
    <aside className="relative z-10 flex h-full w-[260px] shrink-0 flex-col rounded-[28px] bg-[#1C1B20] py-6 text-white shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
      <nav
        aria-label="Filtres"
        className="min-h-0 flex-1 space-y-7 overflow-y-auto px-4 [scrollbar-color:#3A3940_transparent] [scrollbar-width:thin]"
      >
        <Group title="Pays" current={GEO_LABELS[props.geo]} open={false}>
          {GEOS.map((geo) => (
            <Choice
              key={geo}
              active={props.geo === geo}
              onClick={() => props.onGeo(geo)}
            >
              {GEO_LABELS[geo]}
            </Choice>
          ))}
        </Group>
        <Group title="Catégories">
          <Choice
            active={props.level === 'all'}
            onClick={() => props.onLevel('all')}
            count={total}
          >
            Tous les arômes
          </Choice>
          {[...props.counts].map(([level, count]) => (
            <Choice
              key={level}
              active={props.level === level}
              onClick={() => props.onLevel(level)}
              count={count}
              dot={level}
            >
              {LEVEL_LABELS[level]}
            </Choice>
          ))}
        </Group>
        <Group title="Types de produits">
          <Choice
            active={props.productType === null}
            onClick={() => props.onProductType(null)}
          >
            Tous les produits
          </Choice>
          {props.productTypes.map((type) => (
            <Choice
              key={type.code}
              active={props.productType === type.code}
              onClick={() => props.onProductType(type.code)}
            >
              {type.label}
            </Choice>
          ))}
        </Group>
      </nav>
      <button
        type="button"
        onClick={props.onAssistant}
        className="mx-4 mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#6CF5C8] py-3 text-[14px] font-black tracking-[0.08em] text-[#111] uppercase transition hover:brightness-110"
      >
        <span aria-hidden="true">✦</span> Assistant IA
      </button>
    </aside>
  );
}

const GEOS = Object.keys(GEO_LABELS) as GeoCode[];

interface GroupProps {
  title: string;
  /** Choix en cours, rappelé dans le titre quand le groupe est replié. */
  current?: string;
  open?: boolean;
  children: ReactNode;
}

/** Groupe repliable (`<details>` natif : clavier et lecteur d'écran inclus). */
function Group({ title, current, open = true, children }: GroupProps) {
  return (
    <details open={open} className="group">
      <summary className="mb-2 flex cursor-pointer list-none items-center justify-between rounded-full px-3 py-1 text-[11px] font-bold tracking-[0.16em] text-white/45 uppercase transition hover:text-white/80 [&::-webkit-details-marker]:hidden">
        <span>
          {title}
          {current && (
            <span className="ml-2 tracking-normal text-[#6CF5C8] normal-case group-open:hidden">
              {current}
            </span>
          )}
        </span>
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="size-3.5 transition-transform group-open:rotate-180"
        >
          <path
            d="M5 8l5 5 5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </summary>
      <ul className="space-y-1">{children}</ul>
    </details>
  );
}

interface ChoiceProps {
  active: boolean;
  onClick: () => void;
  count?: number;
  dot?: ActionLevel;
  children: ReactNode;
}

/** Onglet façon menu de l'inspiration : la ligne active passe en blanc. */
function Choice({ active, onClick, count, dot, children }: ChoiceProps) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={active}
        onClick={onClick}
        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-full px-3 py-2 text-left text-[13px] font-semibold transition ${active ? 'bg-white text-[#111]' : 'text-white/75 hover:bg-white/10'}`}
      >
        {dot && (
          <span
            className="size-2 shrink-0 rounded-full"
            style={{ background: LEVEL_COLORS[dot] }}
          />
        )}
        <span className="min-w-0 flex-1 truncate">{children}</span>
        {count != null && (
          <span className="text-[11px] tabular-nums opacity-60">{count}</span>
        )}
      </button>
    </li>
  );
}
