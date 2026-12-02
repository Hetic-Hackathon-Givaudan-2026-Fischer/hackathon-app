import type { ReactNode } from 'react';

/** Bandeau fermé par défaut : le titre reste visible, le détail s'ouvre au clic. */
export function DrawerDisclosure({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="group rounded-[8px] border border-[#E5E7EB]">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[13px] font-medium text-[#18181B] [&::-webkit-details-marker]:hidden">
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="size-3.5 shrink-0 text-[#71717A] transition-transform group-open:rotate-90"
        >
          <path
            d="M7 5l6 5-6 5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {title}
      </summary>
      <div className="border-t border-[#E5E7EB] px-4 py-3">{children}</div>
    </details>
  );
}
