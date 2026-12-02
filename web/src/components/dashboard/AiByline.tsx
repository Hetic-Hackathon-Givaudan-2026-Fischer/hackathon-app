interface AiBylineProps {
  /** Faux : texte modèle ou réponse calculée (IA coupée ou non demandée). */
  byAi: boolean;
  model?: string | null;
  seconds?: number | null;
  fallback: string;
}

/** Provenance d'un texte : toujours dire s'il a été rédigé par une IA (ADR 0014). */
export function AiByline({ byAi, model, seconds, fallback }: AiBylineProps) {
  const details = [model, seconds != null && `${Math.round(seconds)} s`];
  const suffix = details.filter(Boolean).join(' · ');
  return (
    <p className="flex items-center gap-1.5 text-[11px] text-white/55">
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${byAi ? 'bg-[#B9A3D6]' : 'bg-[#A1A1AA]'}`}
      />
      {byAi ? `Rédigé par l'IA${suffix ? ` (${suffix})` : ''}` : fallback}
    </p>
  );
}
