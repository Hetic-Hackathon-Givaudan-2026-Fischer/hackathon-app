import type {
  Priorities,
  PriorityItem,
  PriorityLevel,
} from '../../../api/types';
import { formatChange } from '../../../lib/format';
import { LEVEL_TONES, changeTone } from '../ui';

interface PriorityBoardProps {
  priorities: Priorities;
  onSelect: (trendId: number) => void;
}

/** Une colonne par niveau tranché ; « Rien à signaler » réduit à son compte. */
export function PriorityBoard({ priorities, onSelect }: PriorityBoardProps) {
  const neutral = priorities.levels.find((level) => level.level === 'neutral');
  const columns = priorities.levels.filter((level) => level !== neutral);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {columns.map((level) => (
          <LevelColumn key={level.level} level={level} onSelect={onSelect} />
        ))}
      </div>
      <p className="text-[12px] text-[#71717A]">
        {neutral && `${neutral.count} arômes sans signal tranché. `}
        Règle : {priorities.rule}.
      </p>
    </div>
  );
}

interface LevelColumnProps {
  level: PriorityLevel;
  onSelect: (trendId: number) => void;
}

function LevelColumn({ level, onSelect }: LevelColumnProps) {
  const tone = LEVEL_TONES[level.level];
  return (
    <div className="flex flex-col rounded-[8px] border border-[#E5E7EB] bg-[#FAFAFA]">
      <div className={`h-[3px] rounded-t-[8px] ${tone.bar}`} />
      <header className="px-4 pt-3 pb-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className={`text-[14px] font-semibold ${tone.text}`}>
            {level.label}
          </h2>
          <span className="text-[13px] font-semibold text-[#18181B] tabular-nums">
            {level.count}
          </span>
        </div>
        <p className="mt-0.5 text-[12px] leading-[1.4] text-[#71717A]">
          {level.definition}
        </p>
      </header>
      {level.flavors.length === 0 ? (
        <p className="px-4 pb-4 text-[12px] text-[#A1A1AA]">Aucun arôme.</p>
      ) : (
        <ul className="space-y-1.5 px-2 pb-2">
          {level.flavors.map((item) => (
            <li key={item.flavor_id}>
              <FlavorRow item={item} onSelect={onSelect} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface FlavorRowProps {
  item: PriorityItem;
  onSelect: (trendId: number) => void;
}

function FlavorRow({ item, onSelect }: FlavorRowProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(item.flavor_id)}
      title={item.reason}
      className="w-full cursor-pointer rounded-[6px] border border-transparent bg-white px-3 py-2 text-left transition hover:border-[#008075]"
    >
      <span className="flex items-baseline justify-between gap-2">
        <span className="truncate text-[13px] font-medium text-[#18181B]">
          {item.flavor_name}
        </span>
        {item.change_3m != null && (
          <span
            className={`shrink-0 text-[12px] font-semibold tabular-nums ${changeTone(item.change_3m)}`}
          >
            {formatChange(item.change_3m)}
            <span className="sr-only"> à 3 mois</span>
          </span>
        )}
      </span>
      {item.segment && (
        <span className="mt-0.5 block truncate text-[11px] text-[#71717A]">
          {item.segment.label}
        </span>
      )}
    </button>
  );
}
