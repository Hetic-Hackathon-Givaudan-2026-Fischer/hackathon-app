import { FIELD } from './ui';

interface TopbarProps {
  title: string;
  /** Absente : pas de recherche sur cette page. */
  search?: { value: string; onChange: (search: string) => void };
}

export function Topbar(props: TopbarProps) {
  const { title, search } = props;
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
      </div>
    </header>
  );
}

interface SearchFieldProps {
  value: string;
  onChange: (search: string) => void;
  /** Largeur du champ ; le positionnement de l'icône reste interne. */
  className?: string;
  placeholder?: string;
  label?: string;
}

export function SearchField({
  value,
  onChange,
  className = 'w-full sm:w-[340px]',
  placeholder = 'Rechercher un arôme (nom ou identifiant)…',
  label = 'Rechercher un arôme',
}: SearchFieldProps) {
  return (
    <div className={`relative ${className}`}>
      <input
        type="search"
        value={value}
        maxLength={100}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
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
