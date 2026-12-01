import { fetchInsight } from '../../../api/endpoints';
import type { Insight } from '../../../api/types';
import { useSubmission } from '../../../hooks/useSubmission';
import { AiByline } from '../AiByline';
import { BUTTON_SECONDARY, EYEBROW } from '../ui';

/** Explication rédigée par l'IA (ADR 0014) : à la demande, le LLM prend jusqu'à une minute. */
export function InsightSection({ trendId }: { trendId: number }) {
  const { submission, submit } = useSubmission(fetchInsight);
  const generate = () => void submit(trendId);
  return (
    <section
      aria-labelledby="insight-heading"
      aria-busy={submission.state === 'sending'}
      className="rounded-[8px] border border-[#E5E7EB] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="insight-heading" className={EYEBROW}>
          Explication de l'IA
        </h3>
        {submission.state !== 'done' && (
          <button
            type="button"
            onClick={generate}
            disabled={submission.state === 'sending'}
            className={BUTTON_SECONDARY}
          >
            {submission.state === 'sending' ? 'Rédaction…' : 'Générer'}
          </button>
        )}
      </div>
      {submission.state === 'idle' && (
        <p className="mt-2 text-[13px] text-[#71717A]">
          Moteurs de la tendance, opportunité et recommandation, rédigés par le
          LLM à partir des chiffres calculés. Jusqu'à une minute la première
          fois.
        </p>
      )}
      {submission.state === 'sending' && (
        <p role="status" className="mt-2 text-[13px] text-[#71717A]">
          L'IA rédige l'explication…
        </p>
      )}
      {submission.state === 'failed' && (
        <p role="alert" className="mt-2 text-[13px] text-[#B91C1C]">
          {submission.error.status === 503
            ? "IA indisponible : l'API Data/IA ne répond pas."
            : submission.error.message}
        </p>
      )}
      {submission.state === 'done' && (
        <InsightBody insight={submission.result} />
      )}
    </section>
  );
}

function InsightBody({ insight }: { insight: Insight }) {
  return (
    <div className="mt-3 space-y-3 text-[13px] leading-[1.55] text-[#3F3F46]">
      <p className="text-[14px] text-[#18181B]">{insight.summary}</p>
      <p>{insight.evolution_explanation}</p>
      {insight.key_drivers.length > 0 && (
        <ul className="list-disc space-y-1 pl-5">
          {insight.key_drivers.map((driver) => (
            <li key={driver}>{driver}</li>
          ))}
        </ul>
      )}
      <Paragraph title="Opportunité">{insight.business_opportunity}</Paragraph>
      <Paragraph title="Recommandation">{insight.recommendation}</Paragraph>
      {insight.data_limitations.length > 0 && (
        <p className="text-[12px] text-[#71717A]">
          Limites : {insight.data_limitations.join(' ; ')}
        </p>
      )}
      <AiByline
        byAi={insight.generated_by === 'llm'}
        model={insight.model}
        seconds={insight.llm_seconds}
        fallback="Texte modèle : l'IA n'a pas répondu"
      />
    </div>
  );
}

function Paragraph({ title, children }: { title: string; children: string }) {
  return (
    <p>
      <strong className="font-medium text-[#18181B]">{title} : </strong>
      {children}
    </p>
  );
}
