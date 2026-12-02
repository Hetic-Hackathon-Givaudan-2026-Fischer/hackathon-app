import type { TrendDetailRead } from '../../../api/types';

/** En repli CSV, dit que le modèle n'a pas tourné. Sinon rien : le statut et la prévision suffisent. */
export function ModelSection({ trend }: { trend: TrendDetailRead }) {
  if (trend.origin !== 'csv_fallback') return null;
  return (
    <section className="rounded-[8px] border border-dashed border-[#D4D4D8] p-4 text-[13px] text-[#3F3F46]">
      <h3 className="font-medium text-[#18181B]">Modèle non appliqué</h3>
      <p className="mt-1">
        Les données viennent du CSV de repli : indicateurs bruts, sans statut,
        score, verdict ni niveau de confiance.
      </p>
    </section>
  );
}
