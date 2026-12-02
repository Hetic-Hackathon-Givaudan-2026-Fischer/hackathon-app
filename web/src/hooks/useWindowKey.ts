import { useEffect } from 'react';

/**
 * Raccourci clavier global : `handler` sur la touche `key`, seulement si la
 * vue est active (un écran masqué ne doit pas réagir au clavier).
 */
export function useWindowKey(
  key: string,
  handler: (() => void) | undefined,
  active = true,
  /** Vrai : la touche garde son rôle dans un champ (ex. Tab pour quitter le champ). */
  ignoreTyping = false,
) {
  useEffect(() => {
    if (!handler || !active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== key) return;
      if (ignoreTyping && isTypingTarget(event.target)) return;
      event.preventDefault();
      handler();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [key, handler, active, ignoreTyping]);
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}
