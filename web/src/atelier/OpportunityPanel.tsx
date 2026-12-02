import type { ReactNode } from 'react';
import type {
  ForecastCard,
  ForecastConfidence,
  GeoCode,
  HorizonForecast,
} from '../api/types';
import { ForecastChart } from '../components/dashboard/drawer/ForecastChart';
import { ResourceView } from '../components/dashboard/states';
import { VERDICTS } from '../components/dashboard/ui';
import { useForecast } from '../hooks/useTrendsApi';
import {
  formatChange,
  formatCount,
  formatMonth,
  formatShare,
  GEO_LABELS,
} from '../lib/format';
import { CARD, CARD_TITLE, LEVEL_COLORS, MINT, PILL } from './glass';
import { LEVEL_LABELS, type Showcase } from './lineup';

const DARK_CHART = {
  line: MINT,
  text: 'rgba(255,255,255,0.55)',
  grid: 'rgba(255,255,255,0.12)',
  forecastBg: 'rgba(108,245,200,0.06)',
};

/** Vocabulaire vendeur de la confiance à 3 mois (« sûre » : 96,5 % juste). */
const SURETY: Readonly<Record<ForecastConfidence, string>> = {
  high: 'Très sûre',
  medium: 'Sûre',
  low: 'Peu sûre',
};

const ratio = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

interface OpportunityPanelProps {
  showcase: Showcase;
  geo: GeoCode;
  position: string;
  onOpenSheet: () => void;
}

/** En un coup d'œil : niveau, courbe jusqu'en 2027, trois preuves. */
export function OpportunityPanel(props: OpportunityPanelProps) {
  const { showcase, geo, position, onOpenSheet } = props;
  const forecast = useForecast(showcase.id, geo);
  return (
    <div className="flex flex-col gap-4">
      <Heading showcase={showcase} position={position} />
      {forecast.error?.status === 404 ? (
        <p className={`${CARD} text-[14px] text-white/70`}>
          Volume de recherche trop faible ({GEO_LABELS[geo]}) pour prévoir cet
          arôme.
        </p>
      ) : (
        <ResourceView
          resource={forecast}
          loadingLabel="Calcul de la prévision…"
        >
          {({ data }) => <Cards card={data} />}
        </ResourceView>
      )}
      <button
        type="button"
        onClick={onOpenSheet}
        className="self-end cursor-pointer rounded-full bg-white px-5 py-2.5 text-[13px] font-bold tracking-[0.06em] text-[#111] uppercase transition hover:bg-[#6CF5C8]"
      >
        Voir la fiche complète
      </button>
    </div>
  );
}

function Heading({
  showcase,
  position,
}: {
  showcase: Showcase;
  position: string;
}) {
  const color = LEVEL_COLORS[showcase.level];
  return (
    <header className="text-white">
      <p
        className="flex items-center gap-2 text-[13px] font-bold tracking-[0.12em] uppercase"
        style={{ color }}
      >
        <span className="size-2.5 rounded-full" style={{ background: color }} />
        {LEVEL_LABELS[showcase.level]}
        <span className="ml-auto text-white/45 tabular-nums">{position}</span>
      </p>
      <h1 className="mt-1 truncate text-[44px] leading-none font-black tracking-tight uppercase">
        {showcase.name}
      </h1>
    </header>
  );
}

function Cards({ card }: { card: ForecastCard }) {
  const in3Months = card.horizons.find((item) => item.horizon_months === 3);
  return (
    <>
      {card.curve && (
        <section className={CARD} aria-label="Évolution et prévision">
          <div className="flex justify-between">
            <h2 className={CARD_TITLE}>12 derniers mois</h2>
            <h2 className={`${CARD_TITLE} !text-[#6CF5C8]`}>Prévision 2027</h2>
          </div>
          <div className="mt-3">
            <ForecastChart
              curve={card.curve}
              palette={DARK_CHART}
              historyMonths={12}
              fontSize={17}
            />
          </div>
        </section>
      )}
      <section className={CARD} aria-label="Infos clés">
        <h2 className={CARD_TITLE}>Infos clés</h2>
        <ul className="mt-4 space-y-3">
          <DurabilityRow card={card} />
          <DirectionRow horizon={in3Months} />
          <MarketRow card={card} />
        </ul>
      </section>
    </>
  );
}

interface FactProps {
  label: string;
  value: ReactNode;
  note?: string;
  /** Remplissage de la pilule, de 0 à 1 (jauge façon barre de stat). */
  fill?: number;
}

function Fact({ label, value, note, fill }: FactProps) {
  return (
    <li>
      <div className={PILL}>
        {fill != null && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 bg-[#6CF5C8]/25"
            style={{ width: `${Math.round(fill * 100)}%` }}
          />
        )}
        <span className="relative text-[13px] font-bold tracking-[0.08em] text-white/80 uppercase">
          {label}
        </span>
        <span className="relative text-[18px] font-semibold tabular-nums">
          {value}
        </span>
      </div>
      {note && <p className="mt-1 pl-4 text-[12px] text-white/50">{note}</p>}
    </li>
  );
}

function DurabilityRow({ card }: { card: ForecastCard }) {
  const rise = card.current_rise_durability;
  if (!rise)
    return <Fact label="Durabilité" value="—" note="Pas de hausse en cours" />;
  const probability = rise.durable_probability;
  return (
    <Fact
      label="Durabilité"
      value={`${VERDICTS[rise.verdict].label}${probability != null ? ` · ${formatShare(probability)}` : ''}`}
      fill={probability ?? undefined}
      note={`Hausse depuis ${formatMonth(rise.rise_since_month)}${rise.measured_accuracy != null ? ` · verdict juste à ${formatShare(rise.measured_accuracy)}` : ''}`}
    />
  );
}

function DirectionRow({ horizon }: { horizon: HorizonForecast | undefined }) {
  if (!horizon) return <Fact label="Dans 3 mois" value="—" />;
  const up = (horizon.change ?? 0) >= 0;
  return (
    <Fact
      label="Dans 3 mois"
      value={
        <span style={{ color: up ? MINT : LEVEL_COLORS.decline }}>
          {up ? '↗' : '↘'} {formatChange(horizon.change)}
        </span>
      }
      note={`Recherches · prévision ${SURETY[horizon.confidence].toLowerCase()}${horizon.measured_accuracy != null ? ` (juste à ${formatShare(horizon.measured_accuracy)})` : ''}`}
    />
  );
}

function MarketRow({ card }: { card: ForecastCard }) {
  const launches = card.product_launches;
  if (!launches) return <Fact label="Preuve marché" value="—" />;
  const before = launches.share_prev_12m;
  return (
    <Fact
      label="Preuve marché"
      value={`${formatCount(launches.new_products_12m)} produits`}
      note={
        before
          ? `Lancés en 12 mois · part ×${ratio.format(launches.share_12m / before)} vs l'année d'avant`
          : 'Lancés en 12 mois (Open Food Facts)'
      }
    />
  );
}
