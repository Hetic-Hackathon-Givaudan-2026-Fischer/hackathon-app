import type { ProductShareRead, TrendDetailRead } from '../../../api/types';
import { formatShare } from '../../../lib/format';
import { DrawerDisclosure } from './Disclosure';

const sameText = (left: string, right: string) =>
  left.replace(/\s+/g, ' ').trim() === right.replace(/\s+/g, ' ').trim();

interface AnalysisReasonProps {
  trend: TrendDetailRead;
  /**
   * Phrase du bandeau d'action. `null` : pas de prévision.
   * `undefined` : la prévision n'a pas encore répondu.
   */
  actionReason: string | null | undefined;
}

/** Phrase d'analyse, seulement si elle n'est pas déjà celle du bandeau d'action. */
export function AnalysisReason({ trend, actionReason }: AnalysisReasonProps) {
  const reason = trend.analysis?.reason.trim();
  if (!reason || actionReason === undefined) return null;
  if (actionReason !== null && sameText(actionReason, reason)) return null;
  return (
    <section>
      <h3 className="text-[15px] font-medium">Analyse</h3>
      <p className="mt-1 text-[13px] leading-[1.5] text-white/80">{reason}</p>
    </section>
  );
}

/** Types de produits, repliés : le détail des rayons, pas le jugement. */
export function ProductTypesSection({ trend }: { trend: TrendDetailRead }) {
  if (trend.product_types.length === 0) return null;
  return (
    <DrawerDisclosure title="Types de produits">
      <ul className="flex flex-wrap gap-2 text-[12px]">
        {trend.product_types.map((share) => (
          <li
            key={share.code}
            className={`rounded-full px-2.5 py-1 ${share.code === trend.main_product_type ? 'bg-[#6CF5C8]/15 font-medium text-[#6CF5C8]' : 'bg-white/[0.07] text-white/80'}`}
          >
            {share.label} · {shareText(share)}
          </li>
        ))}
      </ul>
    </DrawerDisclosure>
  );
}

function shareText(share: ProductShareRead): string {
  if (share.share === null) return 'déduit de la famille';
  return `${formatShare(share.share)} (${share.products} produits)`;
}
