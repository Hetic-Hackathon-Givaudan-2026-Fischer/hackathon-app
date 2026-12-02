import { useEffect, useRef, useState } from 'react';
import { isAbortError, toApiError, type ApiError } from '../api/client';
import { ask } from '../api/endpoints';
import type { AskRead } from '../api/types';

/** Une question et sa réponse ; `useLlm` gardé pour réessayer à l'identique. */
export type Exchange = { id: number; question: string; useLlm: boolean } & (
  | { state: 'pending' }
  | { state: 'done'; answer: AskRead }
  | { state: 'failed'; error: ApiError }
);

/**
 * Conversation avec `POST /ask`, une question à la fois. Chaque question est
 * indépendante côté Data/IA ; l'historique ne vit que pendant la session.
 */
export function useAssistant() {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const inFlight = useRef<AbortController | null>(null);
  const nextId = useRef(0);

  useEffect(() => () => inFlight.current?.abort(), []);

  async function send(question: string, useLlm: boolean) {
    const controller = new AbortController();
    inFlight.current = controller;
    const base = { id: nextId.current++, question, useLlm };
    const settle = (exchange: Exchange) =>
      setExchanges((list) =>
        list.map((e) => (e.id === base.id ? exchange : e)),
      );
    setExchanges((list) => [...list, { ...base, state: 'pending' }]);
    try {
      const answer = await ask(
        { question, use_llm: useLlm },
        controller.signal,
      );
      settle({ ...base, state: 'done', answer });
    } catch (error) {
      if (!isAbortError(error))
        settle({ ...base, state: 'failed', error: toApiError(error) });
    }
  }

  /** Retire la question en cours ; la rend pour la remettre dans le champ. */
  function cancel(): string | undefined {
    inFlight.current?.abort();
    const pending = exchanges.find((e) => e.state === 'pending');
    setExchanges((list) => list.filter((e) => e.state !== 'pending'));
    return pending?.question;
  }

  function retry(exchange: Exchange) {
    setExchanges((list) => list.filter((e) => e.id !== exchange.id));
    void send(exchange.question, exchange.useLlm);
  }

  function clear() {
    inFlight.current?.abort();
    setExchanges([]);
  }

  const busy = exchanges.some((e) => e.state === 'pending');
  return { exchanges, busy, send, cancel, retry, clear };
}

export type AssistantController = ReturnType<typeof useAssistant>;
