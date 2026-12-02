import { AtelierApp } from './atelier/AtelierApp';
import { useAssistant } from './hooks/useAssistant';

/** Interface interne : le showroom 3D, seule vue de l'app (ADR 0022). */
export function App() {
  const assistant = useAssistant();
  return (
    <div className="fixed inset-0 bg-ink">
      <AtelierApp assistant={assistant} />
    </div>
  );
}
