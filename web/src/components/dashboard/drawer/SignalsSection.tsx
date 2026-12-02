import type { TrendDetailRead } from '../../../api/types';
import { formatDate } from '../../../lib/format';
import { DrawerDisclosure } from './Disclosure';

/** Lien externe Data/IA : http(s) seulement, sinon pas de lien. */
function safeUrl(url: string | null): string | undefined {
  if (!url) return undefined;
  try {
    const { protocol } = new URL(url);
    return protocol === 'https:' || protocol === 'http:' ? url : undefined;
  } catch {
    return undefined;
  }
}

/** Vigilance et sources citées, chacune derrière un bandeau. Pas de seconde courbe. */
export function SignalsSection({ trend }: { trend: TrendDetailRead }) {
  if (trend.origin === 'csv_fallback') return null;
  return (
    <>
      {trend.watch_points.length > 0 && (
        <DrawerDisclosure title="Points de vigilance">
          <ul className="list-disc space-y-1 pl-4 text-[13px] text-[#3F3F46]">
            {trend.watch_points.map((point, index) => (
              <li key={`${index}-${point}`}>{point}</li>
            ))}
          </ul>
        </DrawerDisclosure>
      )}
      {trend.evidence.length > 0 && (
        <DrawerDisclosure title="Sources citées">
          <ul className="space-y-2 text-[13px]">
            {trend.evidence.map((item, index) => (
              <li key={`${index}-${item.url ?? item.title}`}>
                <a
                  href={safeUrl(item.url)}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-[#008075] hover:underline"
                >
                  {item.title ?? `Source ${item.source}`}
                </a>
                <span className="block text-[11px] text-[#71717A]">
                  {item.source} · {formatDate(item.published)}
                </span>
              </li>
            ))}
          </ul>
        </DrawerDisclosure>
      )}
    </>
  );
}
