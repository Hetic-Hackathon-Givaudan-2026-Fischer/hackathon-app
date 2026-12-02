import type { ReactNode } from 'react';
import type { ProductTypeRead, TrendRead } from '../api/types';
import { familyLabel } from '../lib/format';
import { EYEBROW } from '../components/dashboard/ui';
import { GLASS } from './glass';
import { RANKINGS, type RankingId, type ShelfPick } from './assortment';

interface ShelfControlsProps {
  ranking: RankingId;
  onRanking: (ranking: RankingId) => void;
  productTypes: readonly ProductTypeRead[];
  /** `null` : tout est coché. */
  selectedTypes: ReadonlySet<string> | null;
  onToggleType: (id: string) => void;
  onAllTypes: () => void;
  onNoTypes: () => void;
  shown: number;
  matched: number;
  capacity: number;
  pending: boolean;
  /** Les types ne sont pas encore arrivés : ne pas les déclarer absents. */
  typesPending: boolean;
}

/** Première zone du menu : ce qui remplit la gondole. */
export function ShelfControls({
  ranking,
  onRanking,
  productTypes,
  selectedTypes,
  onToggleType,
  onAllTypes,
  onNoTypes,
  shown,
  matched,
  capacity,
  pending,
  typesPending,
}: ShelfControlsProps) {
  const allChecked = selectedTypes === null;
  const summary = pending
    ? 'Chargement des arômes…'
    : matched === 0
      ? 'Aucun arôme pour ces choix'
      : matched > capacity
        ? `${shown} en gondole sur ${matched} correspondants`
        : `${shown} en gondole`;

  return (
    <section aria-labelledby="shelf-controls" className={`${GLASS} px-4 py-4`}>
      <h2 id="shelf-controls" className={EYEBROW}>
        Gondole
      </h2>
      <p className="mt-1 text-[13px] text-[#3F3F46]">{summary}</p>
      <Disclosure
        title="Classement"
        value={RANKINGS.find((choice) => choice.id === ranking)?.label ?? ''}
      >
        <div
          className="mt-2 flex flex-col gap-1"
          role="radiogroup"
          aria-label="Classement"
        >
          {RANKINGS.map((choice) => {
            const active = ranking === choice.id;
            return (
              <label
                key={choice.id}
                title={choice.hint}
                className={`flex cursor-pointer items-start gap-2 rounded-[6px] px-2 py-1.5 text-[13px] ${
                  active ? 'bg-[#008075] text-white' : 'hover:bg-white/60'
                }`}
              >
                <input
                  type="radio"
                  name="shelf-ranking"
                  value={choice.id}
                  checked={active}
                  onChange={() => onRanking(choice.id)}
                  className="mt-0.5 accent-[#008075]"
                />
                <span>
                  <span className="block font-medium">{choice.label}</span>
                  <span
                    className={`block text-[11px] ${active ? 'text-white/80' : 'text-[#71717A]'}`}
                  >
                    {choice.hint}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </Disclosure>
      {typesPending ? null : (
        <ProductTypes
          productTypes={productTypes}
          selectedTypes={selectedTypes}
          allChecked={allChecked}
          onToggleType={onToggleType}
          onAllTypes={onAllTypes}
          onNoTypes={onNoTypes}
        />
      )}
    </section>
  );
}

function ProductTypes({
  productTypes,
  selectedTypes,
  allChecked,
  onToggleType,
  onAllTypes,
  onNoTypes,
}: {
  productTypes: readonly ProductTypeRead[];
  selectedTypes: ReadonlySet<string> | null;
  allChecked: boolean;
  onToggleType: (id: string) => void;
  onAllTypes: () => void;
  onNoTypes: () => void;
}) {
  if (productTypes.length === 0) {
    return (
      <p className="mt-4 text-[12px] text-[#71717A]">
        Types de produits indisponibles : aucun type dans ces données.
      </p>
    );
  }
  const noneChecked = selectedTypes !== null && selectedTypes.size === 0;
  const chosen = productTypes.filter(
    (item) => allChecked || selectedTypes?.has(item.code),
  );
  const value = allChecked
    ? 'Tous'
    : chosen.length === 0
      ? 'Aucun'
      : chosen.length <= 2
        ? chosen.map((item) => item.label).join(', ')
        : `${chosen.length} types`;
  return (
    <Disclosure title="Types de produits" value={value}>
      <div className="mt-2 flex justify-end gap-2 text-[12px]">
        <button
          type="button"
          onClick={onAllTypes}
          disabled={allChecked}
          className="cursor-pointer text-[#008075] underline disabled:cursor-default disabled:text-[#A1A1AA] disabled:no-underline"
        >
          Tout
        </button>
        <button
          type="button"
          onClick={onNoTypes}
          disabled={noneChecked}
          className="cursor-pointer text-[#008075] underline disabled:cursor-default disabled:text-[#A1A1AA] disabled:no-underline"
        >
          Aucun
        </button>
      </div>
      <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1">
        {productTypes.map((item) => {
          const checked =
            allChecked || (selectedTypes?.has(item.code) ?? false);
          return (
            <label
              key={item.code}
              className="flex cursor-pointer items-start gap-2 py-1 text-[13px] text-[#18181B]"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggleType(item.code)}
                className="mt-0.5 accent-[#008075]"
              />
              <span>
                {item.label}
                <span className="ml-1 text-[11px] text-[#71717A]">
                  {item.any_count}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </Disclosure>
  );
}

/** Fermé par défaut : le choix courant reste lisible, la liste est masquée. */
function Disclosure({
  title,
  value,
  children,
}: {
  title: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <details className="group mt-3 border-t border-white/50 pt-3">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-medium text-[#18181B] [&::-webkit-details-marker]:hidden">
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="size-3.5 shrink-0 text-[#71717A] transition-transform group-open:rotate-90"
        >
          <path
            d="M7 5l6 5-6 5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="shrink-0">{title}</span>
        <span className="ml-auto truncate text-right text-[12px] font-normal text-[#71717A]">
          {value}
        </span>
      </summary>
      {children}
    </details>
  );
}

/** Les arômes posés, dans l'ordre du classement, pour ouvrir leur fiche. */
export function ShelfLineup({
  picks,
  selectedId,
  onSelect,
  search,
  status,
}: {
  picks: readonly ShelfPick[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  /** Recherche par nom, alignée à droite de l'en-tête. */
  search: ReactNode;
  /** Chargement, erreur ou liste vide : remplace les lignes. */
  status?: ReactNode;
}) {
  return (
    <section aria-labelledby="shelf-lineup" className={`${GLASS} px-4 py-4`}>
      <div className="flex items-center gap-3">
        <h2 id="shelf-lineup" className={`${EYEBROW} shrink-0`}>
          Arômes en rayon
        </h2>
        {search}
      </div>
      {status ?? (
        <ol className="mt-3 flex flex-col gap-1">
          {picks.map((pick, index) => (
            <li key={pick.trend.id}>
              <LineButton
                trend={pick.trend}
                index={index}
                detail={pick.detail}
                active={pick.trend.id === selectedId}
                onSelect={onSelect}
              />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function LineButton({
  trend,
  index,
  detail,
  active,
  onSelect,
}: {
  trend: TrendRead;
  index: number;
  detail: string;
  active: boolean;
  onSelect: (id: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(trend.id)}
      aria-pressed={active}
      className={`flex w-full cursor-pointer items-center gap-3 rounded-[6px] px-2 py-1.5 text-left ${
        active ? 'bg-[#008075] text-white' : 'hover:bg-white/60'
      }`}
    >
      <span
        className={`w-5 text-[12px] ${active ? 'text-white/80' : 'text-[#A1A1AA]'}`}
      >
        {index + 1}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium">
          {trend.name}
        </span>
        <span
          className={`block truncate text-[11px] ${active ? 'text-white/80' : 'text-[#71717A]'}`}
        >
          {familyLabel(trend.family)}
        </span>
      </span>
      <span
        className={`shrink-0 text-right text-[12px] font-medium ${active ? 'text-white' : 'text-[#3F3F46]'}`}
      >
        {detail}
      </span>
    </button>
  );
}
