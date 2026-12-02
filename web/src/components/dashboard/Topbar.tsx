import { BUTTON_PRIMARY, FIELD } from './ui';

interface TopbarProps {
  title: string;
  /** Absente : pas de recherche sur cette page. */
  search?: { value: string; onChange: (search: string) => void };
  assistantOpen: boolean;
  onToggleAssistant: () => void;
}

export function Topbar(props: TopbarProps) {
  const { title, search, assistantOpen, onToggleAssistant } = props;
  return (
    <header className="flex h-[64px] shrink-0 items-center justify-between gap-4 border-b border-[#E5E7EB] bg-white px-4 lg:px-8">
      <nav
        aria-label="Fil d'Ariane"
        className="hidden items-center gap-2 text-[14px] text-[#71717A] sm:flex"
      >
        <span>Flavours</span>
        <span>/</span>
        <span className="font-medium text-[#18181B]">{title}</span>
      </nav>
      <div className="flex flex-1 items-center justify-end gap-2.5">
        {search && <SearchField {...search} />}
        <button
          type="button"
          onClick={onToggleAssistant}
          aria-pressed={assistantOpen}
          className={`${BUTTON_PRIMARY} shrink-0 ${assistantOpen ? 'ring-2 ring-[#008075]/30' : ''}`}
        >
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d={SPARKLE_ICON} />
          </svg>
          Assistant IA
        </button>
      </div>
    </header>
  );
}

interface SearchFieldProps {
  value: string;
  onChange: (search: string) => void;
}

export function SearchField({ value, onChange }: SearchFieldProps) {
  return (
    <div className="relative w-full sm:w-[340px]">
      <input
        type="search"
        value={value}
        maxLength={100}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Rechercher un arôme (nom ou identifiant)…"
        aria-label="Rechercher un arôme"
        className={`${FIELD} w-full pr-9`}
      />
      <svg
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-[#71717A]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <line x1="20" y1="20" x2="16.2" y2="16.2" />
      </svg>
    </div>
  );
}

const SPARKLE_ICON =
  'M12 2l2.2 5.8L20 10l-5.8 2.2L12 18l-2.2-5.8L4 10l5.8-2.2zM19 15l1 2.5 2.5 1-2.5 1L19 22l-1-2.5-2.5-1 2.5-1z';
