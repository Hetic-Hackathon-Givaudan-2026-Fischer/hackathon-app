import { useCallback, useState } from 'react';
import { AtelierApp } from './atelier/AtelierApp';
import { Dashboard } from './components/dashboard/Dashboard';
import { TabShortcut } from './components/TabShortcut';
import { useWindowKey } from './hooks/useWindowKey';

/**
 * Interface interne : on arrive sur le dashboard ; l'atelier 3D s'ouvre depuis
 * la barre latérale ou avec Tab. Le dashboard reste monté (filtres conservés) ;
 * le moteur 3D n'existe que pendant la visite.
 */
export function App() {
  const [immersive, setImmersive] = useState(false);
  const openImmersive = useCallback(() => setImmersive(true), []);
  const closeImmersive = useCallback(() => setImmersive(false), []);

  useWindowKey('Tab', closeImmersive, immersive);

  return (
    <>
      <div hidden={immersive}>
        <Dashboard active={!immersive} onEnter3D={openImmersive} />
      </div>
      {immersive && (
        <div className="fixed inset-0 bg-ink">
          <AtelierApp />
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
