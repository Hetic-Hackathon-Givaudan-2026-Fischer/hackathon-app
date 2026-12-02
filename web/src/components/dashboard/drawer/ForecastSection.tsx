import { useEffect } from 'react';
import type {
  ForecastAction,
  ForecastCard,
  GeoCode,
  HorizonForecast,
} from '../../../api/types';
import { useForecast } from '../../../hooks/useTrendsApi';
import {
  CONFIDENCE_LABELS,
  GEO_LABELS,
  formatChange,
  formatMonth,
} from '../../../lib/format';
import { ResourceView } from '../states';
import { EYEBROW, LEVEL_TONES, VERDICTS, changeTone } from '../ui';
import { ForecastChart } from './ForecastChart';

const pct = (ratio: number) => `${Math.round(ratio * 100)} %`;

interface ForecastSectionProps {
  trendId: number;
  geo: GeoCode;
  /** Phrase du bandeau, pour ne pas la répéter dans l'analyse. `null` : pas de prévision. */
  onActionReason?: (reason: string | null) => void;
}

/** `/trends/{id}/forecast` : action recommandée, courbe et horizons 3/6/12 mois. */
export function ForecastSection({
  trendId,
  geo,
  onActionReason,
}: ForecastSectionProps) {
  const forecast = useForecast(trendId, geo);
  useEffect(() => {
    if (!onActionReason || forecast.loading) return;
    if (forecast.error || !forecast.data) onActionReason(null);
    else onActionReason(forecast.data.data.action.reason);
  }, [forecast.loading, forecast.error, forecast.data, onActionReason]);
  // 404 : arôme trop peu recherché dans ce pays, pas une panne
  if (forecast.error?.status === 404) {
    return (
      <section className="rounded-[8px] border border-dashed border-[#D4D4D8] p-4 text-[13px] text-[#3F3F46]">
        <h3 className="font-medium text-[#18181B]">Pas de prévision</h3>
        <p className="mt-1">
          Volume de recherche trop faible ({GEO_LABELS[geo]}) pour prévoir.
        </p>
      </section>
    );
  }
  return (
    <ResourceView resource={forecast} loadingLabel="Calcul de la prévision…">
      {({ data }) => <ForecastBody card={data} />}
    </ResourceView>
  );
}

function ForecastBody({ card }: { card: ForecastCard }) {
  const durability = card.current_rise_durability;
  return (
    <section aria-label="Prévision" className="space-y-4">
      <ActionCallout action={card.action} />
      {card.curve && (
        <figure className="rounded-[8px] border border-[#E5E7EB] p-4">
          <figcaption className="flex flex-wrap justify-between gap-2">
            <span className={EYEBROW}>Recherches · {card.geo_label}</span>
            <span className="text-[11px] text-[#71717A]">
              100 = {card.curve.index_base}
            </span>
          </figcaption>
          <div className="mt-2">
            <ForecastChart curve={card.curve} />
          </div>
        </figure>
      )}
      <HorizonTiles horizons={card.horizons} baseline={card.baseline} />
      {durability && (
        <p className="text-[12px] text-[#71717A]">
          Hausse en cours depuis {formatMonth(durability.rise_since_month)} ·
          verdict {VERDICTS[durability.verdict].label.toLowerCase()}
          {durability.durable_probability != null &&
            ` (probabilité durable ${pct(durability.durable_probability)})`}
        </p>
      )}
    </section>
  );
}

function ActionCallout({ action }: { action: ForecastAction }) {
  const tone = LEVEL_TONES[action.level];
  return (
    <div className={`rounded-[8px] p-4 ${tone.bg}`}>
      <h3 className={`text-[15px] font-semibold ${tone.text}`}>
        {action.label}
      </h3>
      <p className="mt-1 text-[13px] text-[#3F3F46]">{action.reason}</p>
      {action.measured_accuracy != null && (
        <p className="mt-2 text-[12px] text-[#71717A]">
          Signal juste dans {pct(action.measured_accuracy)} des cas
          {action.evidence_note ? ` : ${action.evidence_note}` : ''}.
        </p>
      )}
    </div>
  );
}

interface HorizonTilesProps {
  horizons: HorizonForecast[];
  baseline: string;
}

function HorizonTiles({ horizons, baseline }: HorizonTilesProps) {
  return (
    <div>
      <dl className="grid grid-cols-3 gap-3">
        {horizons.map((horizon) => (
          <HorizonTile key={horizon.horizon_months} horizon={horizon} />
        ))}
      </dl>
      <p className="mt-2 text-[11px] text-[#71717A]">
        Évolution vs {baseline} ; fourchette à 80 %.
      </p>
    </div>
  );
}

function HorizonTile({ horizon }: { horizon: HorizonForecast }) {
  const { low, high } = horizon.range_80;
  return (
    <div className="rounded-[8px] border border-[#E5E7EB] bg-[#FAFAFA] p-3">
      <dt className={EYEBROW}>Dans {horizon.horizon_months} mois</dt>
      <dd
        className={`mt-1 text-[20px] font-semibold tabular-nums ${changeTone(horizon.direction && horizon.change)}`}
      >
        {formatChange(horizon.change)}
      </dd>
      <dd className="text-[11px] text-[#71717A] tabular-nums">
        {formatChange(low)} à {formatChange(high)}
      </dd>
      <dd className="mt-1.5 text-[12px] text-[#3F3F46]">
        {horizon.direction ? 'Direction sûre' : 'Direction non tranchée'} ·
        confiance {CONFIDENCE_LABELS[horizon.confidence].toLowerCase()}
      </dd>
    </div>
  );
}
