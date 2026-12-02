import { useCallback, useState } from 'react';
import { AtelierApp } from './atelier/AtelierApp';
import { Dashboard } from './components/dashboard/Dashboard';
import { TabShortcut } from './components/TabShortcut';
import { useAssistant } from './hooks/useAssistant';
import { useWindowKey } from './hooks/useWindowKey';

/**
 * Interface interne : on arrive sur le dashboard ; l'atelier 3D s'ouvre depuis
 * la barre latérale ou avec Tab. Le dashboard reste monté (filtres conservés) ;
 * le moteur 3D n'existe que pendant la visite.
 */
export function App() {
  const [immersive, setImmersive] = useState(false);
  const assistant = useAssistant();
  const openImmersive = useCallback(() => setImmersive(true), []);
  const closeImmersive = useCallback(() => setImmersive(false), []);

  useWindowKey('Tab', closeImmersive, immersive, true);

  return (
    <>
      <div hidden={immersive}>
        <Dashboard
          active={!immersive}
          assistant={assistant}
          onEnter3D={openImmersive}
        />
      </div>
      {immersive && (
        <div className="fixed inset-0 bg-ink">
          <AtelierApp assistant={assistant} />
          <TabShortcut
            label="Retour au dashboard"
            title="Appuyez sur Tab pour revenir au dashboard"
            onClick={closeImmersive}
          />
        </div>
      )}
    </>
  );
}
