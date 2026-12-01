import { useState } from 'react';
import type { GeoCode, RadarItem } from '../../../api/types';
import {
  GEO_LABELS,
  MISSING,
  formatMonth,
  geoLabel,
} from '../../../lib/format';
import { BUTTON_SECONDARY, EYEBROW } from '../ui';
import { EmptyState } from '../states';

const PREVIEW = 8;
const HEAD = `${EYEBROW} px-4 py-3 whitespace-nowrap`;
const ratio = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

interface RadarTableProps {
  items: RadarItem[];
  geo: GeoCode;
  onSelect: (trendId: number) => void;
}

/** Décollages dans un pays meneur, que le suiveur reprend d'habitude avec retard. */
export function RadarTable({ items, geo, onSelect }: RadarTableProps) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? items : items.slice(0, PREVIEW);
  return (
    <>
      <header className="border-b border-[#E5E7EB] p-5">
        <h2 id="radar-heading" className="text-[18px] font-medium">
          Radar de diffusion
        </h2>
        <p className="mt-1 text-[13px] text-[#71717A]">
          {geo === 'WORLD'
            ? 'Arômes qui décollent dans un pays en avance sur les autres.'
            : `Arômes qui décollent ailleurs et que ${GEO_LABELS[geo]} suit d'habitude.`}{' '}
          « × base » : combien de fois plus souvent le suiveur reprend la hausse
          que le hasard.
        </p>
      </header>
      {items.length === 0 ? (
        <EmptyState>Aucun décollage à surveiller pour ce pays.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#FAFAFA]">
                <th className={HEAD}>Arôme</th>
                <th className={HEAD}>Décollage</th>
                <th className={HEAD}>Puis</th>
                <th className={`${HEAD} text-right`}>Repris sous 12 mois</th>
                <th className={`${HEAD} text-right`}>× base</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
              {shown.map((item) => (
                <RadarRow
                  key={`${item.flavor_id}-${item.leader_geo}-${item.follower_geo}`}
                  item={item}
                  onSelect={onSelect}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {items.length > PREVIEW && (
        <div className="border-t border-[#E5E7EB] p-3 text-center">
          <button
            type="button"
            onClick={() => setExpanded((open) => !open)}
            className={BUTTON_SECONDARY}
          >
            {expanded ? 'Réduire' : `Voir les ${items.length} décollages`}
          </button>
        </div>
      )}
    </>
  );
}

interface RadarRowProps {
  item: RadarItem;
  onSelect: (trendId: number) => void;
}

function RadarRow({ item, onSelect }: RadarRowProps) {
  const rate = item.followed_12m_rate;
  return (
    <tr className="transition hover:bg-[#F9F9FB]">
      <td className="px-4 py-3">
        <button
          type="button"
          onClick={() => onSelect(item.flavor_id)}
          className="cursor-pointer text-left font-medium text-[#18181B] hover:text-[#008075]"
        >
          {item.flavor_name}
        </button>
      </td>
      <td className="px-4 py-3 whitespace-nowrap text-[#3F3F46]">
        {geoLabel(item.leader_geo)} · {formatMonth(item.takeoff_month)}
      </td>
      <td className="px-4 py-3 whitespace-nowrap text-[#3F3F46]">
        {geoLabel(item.follower_geo)}, ~{item.typical_lead_months} mois après
      </td>
      <td className="px-4 py-3 text-right text-[#3F3F46] tabular-nums">
        {rate == null ? MISSING : `${Math.round(rate * 100)} %`}
      </td>
      <td className="px-4 py-3 text-right font-semibold text-[#008075] tabular-nums">
        {item.lift == null ? MISSING : `×${ratio.format(item.lift)}`}
      </td>
    </tr>
  );
}
