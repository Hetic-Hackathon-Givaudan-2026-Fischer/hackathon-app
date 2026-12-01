import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { ASK_MAX_LENGTH, ASK_MIN_LENGTH } from '../../../api/types';
import { useAssistant } from '../../../hooks/useAssistant';
import { useAiHealth } from '../../../hooks/useTrendsApi';
import { BUTTON_PRIMARY, BUTTON_SECONDARY, FIELD } from '../ui';
import { AssistantMessage } from './AssistantMessage';

const SUGGESTIONS = [
  'Quels arômes lancer en France dans les boissons ?',
  'Quels arômes sont en recul au Japon ?',
  "L'ube est-il une tendance durable ?",
];

interface AssistantPanelProps {
  open: boolean;
  onClose: () => void;
  onSelect: (trendId: number) => void;
}

/** Panneau ancré à droite ; reste monté fermé pour garder la conversation. */
export function AssistantPanel({
  open,
  onClose,
  onSelect,
}: AssistantPanelProps) {
  const assistant = useAssistant();
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const count = assistant.exchanges.length;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [count]);

  function send(question: string, useLlm: boolean) {
    setDraft('');
    void assistant.send(question, useLlm);
  }

  return (
    <aside
      hidden={!open}
      aria-label="Assistant IA"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[420px] flex-col border-l border-[#E5E7EB] bg-white shadow-xl lg:static lg:z-auto lg:w-[400px] lg:shrink-0 lg:shadow-none"
    >
      <PanelHeader
        onClose={onClose}
        onClear={count > 0 ? assistant.clear : undefined}
      />
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {count === 0 ? (
          <Intro onAsk={(question) => send(question, true)} />
        ) : (
          <ol className="space-y-6">
            {assistant.exchanges.map((exchange) => (
              <AssistantMessage
                key={exchange.id}
                exchange={exchange}
                onSelect={onSelect}
                onRetry={assistant.retry}
              />
            ))}
          </ol>
        )}
        <div ref={endRef} />
      </div>
      <Composer
        open={open}
        draft={draft}
        busy={assistant.busy}
        onDraft={setDraft}
        onSend={send}
        onCancel={() => setDraft(assistant.cancel() ?? '')}
      />
    </aside>
  );
}

interface PanelHeaderProps {
  onClose: () => void;
  onClear: (() => void) | undefined;
}

function PanelHeader({ onClose, onClear }: PanelHeaderProps) {
  return (
    <header className="flex h-[64px] shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] px-5">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-[#18181B]">Assistant</h2>
        <AiStatus />
      </div>
      <div className="flex shrink-0 gap-2">
        {onClear && (
          <button type="button" onClick={onClear} className={BUTTON_SECONDARY}>
            Effacer
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer l'assistant"
          className={BUTTON_SECONDARY}
        >
          ✕
        </button>
      </div>
    </header>
  );
}

/** `/ai/health` : l'IA répond-elle, avec quel modèle ? */
function AiStatus() {
  const { data, error } = useAiHealth();
  const ready = data?.reachable && data.model_installed;
  const label = error
    ? 'Data/IA injoignable'
    : !data
      ? 'Vérification…'
      : ready
        ? `IA prête · ${data.model}`
        : 'IA coupée : réponses calculées';
  return (
    <p className="flex items-center gap-1.5 truncate text-[11px] text-[#71717A]">
      <span
        className={`size-1.5 rounded-full ${ready ? 'bg-[#008075]' : error ? 'bg-[#B91C1C]' : 'bg-[#C29B38]'}`}
      />
      {label}
    </p>
  );
}

function Intro({ onAsk }: { onAsk: (question: string) => void }) {
  return (
    <div className="space-y-4 text-[13px] leading-[1.55] text-[#3F3F46]">
      <p>
        Posez une question sur les tendances : un pays, un segment, un arôme.
        Chaque réponse cite les faits calculés par Data/IA sur lesquels elle
        s'appuie.
      </p>
      <ul className="space-y-2">
        {SUGGESTIONS.map((question) => (
          <li key={question}>
            <button
              type="button"
              onClick={() => onAsk(question)}
              className="w-full cursor-pointer rounded-[6px] border border-[#E5E7EB] px-3 py-2 text-left text-[13px] text-[#18181B] transition hover:border-[#008075]"
            >
              {question}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface ComposerProps {
  open: boolean;
  draft: string;
  busy: boolean;
  onDraft: (draft: string) => void;
  onSend: (question: string, useLlm: boolean) => void;
  onCancel: () => void;
}

/** Entrée envoie, Maj+Entrée va à la ligne. */
function Composer({
  open,
  draft,
  busy,
  onDraft,
  onSend,
  onCancel,
}: ComposerProps) {
  const [quick, setQuick] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const question = draft.trim();
  const valid = question.length >= ASK_MIN_LENGTH;

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (valid && !busy) onSend(question, !quick);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (
      event.key !== 'Enter' ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return;
    event.preventDefault();
    submit();
  }

  return (
    <form
      onSubmit={submit}
      className="shrink-0 space-y-2 border-t border-[#E5E7EB] p-4"
    >
      <textarea
        ref={inputRef}
        value={draft}
        rows={2}
        maxLength={ASK_MAX_LENGTH}
        onChange={(event) => onDraft(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Quels arômes surveiller au Brésil ?"
        aria-label="Votre question"
        className={`${FIELD} h-auto w-full resize-none py-2 leading-[1.5]`}
      />
      <div className="flex items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[#3F3F46]">
          <input
            type="checkbox"
            checked={quick}
            onChange={(event) => setQuick(event.target.checked)}
            className="accent-[#008075]"
          />
          Réponse rapide, sans IA
        </label>
        {busy ? (
          <button type="button" onClick={onCancel} className={BUTTON_SECONDARY}>
            Annuler
          </button>
        ) : (
          <button type="submit" disabled={!valid} className={BUTTON_PRIMARY}>
            Envoyer
          </button>
        )}
      </div>
    </form>
  );
}
