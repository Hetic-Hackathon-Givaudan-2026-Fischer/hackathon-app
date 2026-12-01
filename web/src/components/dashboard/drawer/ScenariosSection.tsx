import type { GeoCode, ScenarioCard } from '../../../api/types';
import { useScenarios } from '../../../hooks/useTrendsApi';
import { formatChange } from '../../../lib/format';
import { AiByline } from '../AiByline';
import { ResourceView } from '../states';
import { EYEBROW, changeTone } from '../ui';

const CASES = [
  ['high', 'Haut'],
  ['central', 'Central'],
  ['low', 'Bas'],
] as const;

interface ScenariosSectionProps {
  trendId: number;
  geo: GeoCode;
}

/** `/trends/{id}/scenarios` : texte pré-rédigé chez Data/IA, donc immédiat. */
export function ScenariosSection({ trendId, geo }: ScenariosSectionProps) {
  const scenarios = useScenarios(trendId, geo);
  // 404 : pas de prévision pour ce pays, déjà dit par la section Prévision
  if (scenarios.error?.status === 404) return null;
  return (
    <section
      aria-labelledby="scenarios-heading"
      className="rounded-[8px] border border-[#E5E7EB] p-4"
    >
      <h3 id="scenarios-heading" className={EYEBROW}>
        Scénarios à 12 mois
      </h3>
      <ResourceView
        resource={scenarios}
        loadingLabel="Chargement des scénarios…"
      >
        {({ data }) => <ScenarioList card={data} />}
      </ResourceView>
    </section>
  );
}

function ScenarioList({ card }: { card: ScenarioCard }) {
  return (
    <div className="mt-3 space-y-3">
      <ul className="divide-y divide-[#E5E7EB]">
        {CASES.map(([key, label]) => (
          <li key={key} className="grid grid-cols-[72px_1fr] gap-3 py-2.5">
            <div>
              <span className="block text-[11px] text-[#71717A]">{label}</span>
              <span
                className={`text-[15px] font-semibold tabular-nums ${changeTone(card.figures[key])}`}
              >
                {formatChange(card.figures[key])}
              </span>
            </div>
            <p className="text-[13px] leading-[1.5] text-[#3F3F46]">
              {card.texts[key]}
            </p>
          </li>
        ))}
      </ul>
      <p className="rounded-[6px] bg-[#FAFAFA] p-3 text-[13px] leading-[1.5] text-[#3F3F46]">
        <strong className="font-medium text-[#18181B]">À surveiller : </strong>
        {card.texts.watch}
      </p>
      <AiByline
        byAi={card.generated_by === 'llm'}
        model={card.model}
        fallback="Texte modèle, sans IA"
      />
    </div>
  );
}
