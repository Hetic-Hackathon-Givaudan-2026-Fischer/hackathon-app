import { Modal } from '../Modal';
import { TrendSheet } from './TrendSheet';

interface TrendDrawerProps {
  trendId: string;
  /** Dashboard visible : sinon (3D ouverte), Échap ne ferme pas la fiche. */
  active: boolean;
  onClose: () => void;
  onEnter3D: () => void;
}

/** Fiche d'un arôme, en tiroir par-dessus le dashboard. */
export function TrendDrawer(props: TrendDrawerProps) {
  const { trendId, active, onClose, onEnter3D } = props;

  return (
    <Modal
      placement="end"
      active={active}
      onDismiss={onClose}
      labelledBy="fiche-arome-titre"
      className="flex h-full w-[680px] max-w-full flex-col overflow-hidden border-l border-[#E5E7EB] bg-white text-[#18181B]"
    >
      <TrendSheet trendId={trendId} onClose={onClose} onEnter3D={onEnter3D} />
    </Modal>
  );
}
