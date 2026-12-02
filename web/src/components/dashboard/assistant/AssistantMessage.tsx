import type { AnswerBlock, AskFact, AskRead } from '../../../api/types';
import type { Exchange } from '../../../hooks/useAssistant';
import { GEO_LABELS, SEGMENT_LABELS } from '../../../lib/format';
import { AiByline } from '../AiByline';
import { BUTTON_SECONDARY } from '../ui';

interface AssistantMessageProps {
  exchange: Exchange;
  onSelect: (trendId: number) => void;
  onRetry: (exchange: Exchange) => void;
}

/** Une question de l'utilisateur, puis l'attente, l'erreur ou la réponse. */
export function AssistantMessage({
  exchange,
  onSelect,
  onRetry,
}: AssistantMessageProps) {
  return (
    <li className="space-y-2">
      <p className="ml-auto w-fit max-w-[85%] rounded-[14px] rounded-br-[4px] bg-[#008075] px-3 py-2 text-[13px] leading-[1.45] text-white">
        {exchange.question}
      </p>
      {exchange.state === 'pending' && <Pending useLlm={exchange.useLlm} />}
      {exchange.state === 'failed' && (
        <div role="alert" className="space-y-2 text-[13px]">
          <p className="text-[#B91C1C]">
            {exchange.error.status === 503
              ? "Assistant indisponible : l'API Data/IA ne répond pas."
              : exchange.error.message}
          </p>
          <button
            type="button"
            onClick={() => onRetry(exchange)}
            className={BUTTON_SECONDARY}
          >
            Réessayer
          </button>
        </div>
      )}
      {exchange.state === 'done' && (
        <Answer id={exchange.id} answer={exchange.answer} onSelect={onSelect} />
      )}
    </li>
  );
}

function Pending({ useLlm }: { useLlm: boolean }) {
  return (
    <p
      role="status"
      className="flex items-center gap-2 text-[13px] text-[#71717A]"
    >
      <span className="size-3 animate-spin rounded-full border-2 border-[#78608D] border-t-transparent" />
      {useLlm ? "L'IA rédige sa réponse, jusqu'à une minute…" : 'Calcul…'}
    </p>
  );
}

interface AnswerProps {
  id: number;
  answer: AskRead;
  onSelect: (trendId: number) => void;
}

function Answer({ id, answer, onSelect }: AnswerProps) {
  const cited = answer.facts.filter((fact) => answer.sources.includes(fact.id));
  const others = answer.facts.filter(
    (fact) => !answer.sources.includes(fact.id),
  );
  return (
    <div className="space-y-3">
      <Understood answer={answer} onSelect={onSelect} />
      <AnswerBody id={id} answer={answer} />
      {answer.problem && (
        <p className="text-[12px] text-[#B45309]">{answer.problem}</p>
      )}
      {cited.length > 0 && (
        <FactList id={id} facts={cited} onSelect={onSelect} />
      )}
      {others.length > 0 && (
        <details className="text-[12px] text-[#71717A]">
          <summary className="cursor-pointer">
            Autres faits consultés ({others.length})
          </summary>
          <FactList id={id} facts={others} onSelect={onSelect} />
        </details>
      )}
      <AiByline
        byAi={answer.generated_by === 'llm'}
        model={answer.model}
        seconds={answer.seconds}
        fallback="Réponse calculée, sans IA"
      />
    </div>
  );
}

/** Sections calculées par l'API (`blocks`) ; à défaut, le texte brut. */
function AnswerBody({ id, answer }: { id: number; answer: AskRead }) {
  const blocks: AnswerBlock[] = answer.blocks?.length
    ? answer.blocks
    : [{ kind: 'text', items: [answer.answer] }];
  return (
    <div className="space-y-3 text-[14px] leading-[1.55] text-[#18181B]">
      {blocks.map((block, index) => (
        <section key={index}>
          {block.title && (
            <h3 className="mb-1 text-[13px] font-semibold text-[#008075]">
              {block.title}
            </h3>
          )}
          <BlockContent id={id} block={block} />
        </section>
      ))}
    </div>
  );
}

function BlockContent({ id, block }: { id: number; block: AnswerBlock }) {
  if (block.kind === 'text') {
    return (
      <p>
        <AnswerText id={id} text={block.items.join(' ')} />
      </p>
    );
  }
  if (block.kind === 'chips') {
    return (
      <ul className="flex flex-wrap gap-1.5">
        {block.items.map((item) => (
          <li
            key={item}
            className="rounded-full bg-[#F4F4F5] px-2.5 py-0.5 text-[12px] font-medium text-[#3F3F46]"
          >
            <AnswerText id={id} text={item} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="list-disc space-y-1 pl-5 marker:text-[#A1A1AA]">
      {block.items.map((item) => (
        <li key={item} className="first-letter:uppercase">
          <AnswerText id={id} text={item} />
        </li>
      ))}
    </ul>
  );
}

/** `[F4]` du texte → renvoi vers le fait 4 listé sous la réponse. */
function AnswerText({ id, text }: { id: number; text: string }) {
  // split avec groupe capturant : les indices impairs sont les numéros de faits
  return text.split(/\[F(\d+)\]/).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      <a
        key={index}
        href={`#fact-${id}-${part}`}
        aria-label={`Fait ${part}`}
        className="mx-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-[4px] bg-[#EFEAF3] px-1 align-[2px] text-[10px] font-semibold text-[#78608D] no-underline hover:bg-[#78608D] hover:text-white"
      >
        {part}
      </a>
    ),
  );
}

/** Ce que Data/IA a compris de la question : pays, segment, arômes. */
function Understood({
  answer,
  onSelect,
}: {
  answer: AskRead;
  onSelect: (trendId: number) => void;
}) {
  const { geos, segment, flavors } = answer.interpretation;
  const scope = [
    ...geos.map((geo) => GEO_LABELS[geo]),
    segment && SEGMENT_LABELS[segment],
  ];
  if (scope.filter(Boolean).length === 0 && flavors.length === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#71717A]">
      Compris :
      {scope.filter(Boolean).map((label) => (
        <span
          key={label}
          className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[#3F3F46]"
        >
          {label}
        </span>
      ))}
      {flavors.map((flavor) => (
        <button
          key={flavor.flavor_id}
          type="button"
          onClick={() => onSelect(flavor.flavor_id)}
          className="cursor-pointer rounded-full bg-[#E6F2F1] px-2 py-0.5 font-medium text-[#008075] hover:bg-[#008075] hover:text-white"
        >
          {flavor.flavor_name}
        </button>
      ))}
    </p>
  );
}

interface FactListProps {
  id: number;
  facts: AskFact[];
  onSelect: (trendId: number) => void;
}

function FactList({ id, facts, onSelect }: FactListProps) {
  return (
    <ol className="mt-2 space-y-1.5 border-l-2 border-[#EFEAF3] pl-3">
      {facts.map((fact) => (
        <li
          key={fact.id}
          id={`fact-${id}-${fact.id}`}
          className="scroll-mt-4 text-[12px] leading-[1.5] text-[#3F3F46] target:bg-[#EFEAF3]"
        >
          <span className="mr-1.5 font-semibold text-[#78608D]">{fact.id}</span>
          {fact.text}
          {fact.flavor_id != null && (
            <button
              type="button"
              onClick={() => onSelect(fact.flavor_id as number)}
              className="ml-1.5 cursor-pointer font-medium text-[#008075] hover:underline"
            >
              Voir la fiche
            </button>
          )}
        </li>
      ))}
    </ol>
  );
}
