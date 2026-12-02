import { fetchOpportunityReport } from '../../../api/endpoints';
import type { GeoCode } from '../../../api/types';
import { useSubmission } from '../../../hooks/useSubmission';
import { BUTTON_SECONDARY } from '../ui';

/** Enregistre un fichier reçu de l'API sous son nom. */
function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), {
    href: url,
    download: filename,
  }).click();
  // Laisse au navigateur le temps de lancer le téléchargement
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Rapport d'opportunité en PDF : jusqu'à une minute si l'analyse IA n'est pas prête. */
export function ReportButton({
  trendId,
  geo,
}: {
  trendId: number;
  geo: GeoCode;
}) {
  const { submission, submit } = useSubmission(fetchOpportunityReport);
  const sending = submission.state === 'sending';

  async function download() {
    const report = await submit(trendId, geo);
    if (report) save(report.blob, report.filename);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void download()}
        disabled={sending}
        aria-busy={sending}
        className={BUTTON_SECONDARY}
      >
        {sending ? 'Préparation du rapport…' : 'Télécharger le rapport PDF'}
      </button>
      {submission.state === 'failed' && (
        <p role="alert" className="text-[12px] text-[#B91C1C]">
          {submission.error.message}
        </p>
      )}
    </div>
  );
}
