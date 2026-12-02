import type { GeoCode } from '../../../api/types';
import { Modal } from '../Modal';
import { TrendSheet } from './TrendSheet';

interface TrendDrawerProps {
  trendId: number;
  /** Pays des prévisions : celui choisi sur la page Prévisions. */
  geo: GeoCode;
  /** Dashboard visible : sinon (3D ouverte), Échap ne ferme pas la fiche. */
  active: boolean;
  onClose: () => void;
  onEnter3D: () => void;
}

/** Tiroir du dashboard : la fiche est `TrendSheet`, ancrée à droite. */
export function TrendDrawer(props: TrendDrawerProps) {
  const { trendId, geo, active, onClose, onEnter3D } = props;
  return (
    <Modal
      placement="end"
      active={active}
      onDismiss={onClose}
      labelledBy="fiche-arome-titre"
      className="flex h-full w-[680px] max-w-full flex-col overflow-hidden border-l border-[#E5E7EB] bg-white text-[#18181B]"
    >
      <TrendSheet
        trendId={trendId}
        geo={geo}
        onClose={onClose}
        onEnter3D={onEnter3D}
        className="flex h-full min-h-0 flex-col overflow-hidden"
      />
    </Modal>
  );
}
