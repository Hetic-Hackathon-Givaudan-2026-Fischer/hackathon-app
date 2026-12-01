import { useCallback, useEffect, useState } from 'react';
import { useTrendFilters } from '../../hooks/useTrendFilters';
import {
  useFamilies,
  useProductTypes,
  useSummary,
} from '../../hooks/useTrendsApi';
import { TrendDrawer } from './drawer/TrendDrawer';
import { FallbackBanner } from './FallbackBanner';
import { KpiCards, TopGrowing } from './KpiCards';
import { AssistantPanel } from './assistant/AssistantPanel';
import { ForecastsPage, type ForecastScope } from './forecasts/ForecastsPage';
import { Sidebar, type DashboardView } from './Sidebar';
import { Topbar } from './Topbar';
import { SimulationDialog } from './SimulationDialog';
import { TrendsPanel } from './TrendsPanel';
import { BUTTON_SECONDARY } from './ui';

// Police du prototype « CRM » : Inter, sinon la police système
const DASHBOARD_FONT = "'Inter', system-ui, -apple-system, sans-serif";

const VIEW_TITLES: Record<DashboardView, string> = {
  forecasts: 'Prévisions',
  trends: "Tendances d'arômes",
};

interface DashboardProps {
  /** Faux pendant la 3D : le dashboard reste monté mais ne réagit plus au clavier. */
  active: boolean;
  onEnter3D: () => void;
}

/** Dashboard interne : prévisions, tendances, fiche et assistant IA. */
export function Dashboard({ active, onEnter3D }: DashboardProps) {
  const summary = useSummary();
  const families = useFamilies().data?.items ?? [];
  const productTypes = useProductTypes().data?.items ?? [];
  const filters = useTrendFilters();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [simulation, setSimulation] = useState(false);
  const [view, setView] = useState<DashboardView>('forecasts');
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [scope, setScope] = useState<ForecastScope>({
    geo: 'WORLD',
    segment: undefined,
  });
  const closeDrawer = useCallback(() => setSelectedId(null), []);
  const origin = summary.data?.origin;
  const dialogOpen = selectedId !== null || simulation;

  useEffect(() => {
    if (!active || dialogOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.shiftKey || event.altKey) return;
      if (event.ctrlKey || event.metaKey) return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      onEnter3D();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, dialogOpen, onEnter3D]);

  return (
    <div
      className="fixed inset-0 z-30 flex overflow-hidden bg-[#FAFAFA] text-[#111111]"
      style={{ fontFamily: DASHBOARD_FONT }}
    >
      <Sidebar
        view={view}
        onView={setView}
        origin={origin}
        onEnter3D={onEnter3D}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar
          title={VIEW_TITLES[view]}
          search={
            view === 'trends'
              ? {
                  value: filters.filters.search,
                  onChange: (search) => filters.update({ search }),
                }
              : undefined
          }
          assistantOpen={assistantOpen}
          onToggleAssistant={() => setAssistantOpen((open) => !open)}
        />
        <main className="flex-1 overflow-y-auto p-4 lg:p-8">
          <div className="mx-auto max-w-[1600px] space-y-6">
            {view === 'forecasts' ? (
              <ForecastsPage
                scope={scope}
                onScope={setScope}
                onSelect={setSelectedId}
              />
            ) : (
              <>
                <PageHeader
                  onEnter3D={onEnter3D}
                  onSimulate={() => setSimulation(true)}
                />
                <FallbackBanner
                  origin={origin}
                  dataDate={summary.data?.data_date}
                />
                <KpiCards summary={summary} />
                <TopGrowing summary={summary.data} onSelect={setSelectedId} />
                <TrendsPanel
                  filters={filters}
                  families={families}
                  productTypes={productTypes}
                  summary={summary.data}
                  onSelect={setSelectedId}
                />
              </>
            )}
          </div>
        </main>
      </div>
      <AssistantPanel
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        onSelect={setSelectedId}
      />
      {selectedId !== null && (
        <TrendDrawer
          key={selectedId}
          trendId={selectedId}
          geo={scope.geo}
          active={active}
          onClose={closeDrawer}
          onEnter3D={onEnter3D}
        />
      )}
      {simulation && <SimulationDialog onClose={() => setSimulation(false)} />}
    </div>
  );
}

interface PageHeaderProps {
  onEnter3D: () => void;
  onSimulate: () => void;
}

/** Champ de saisie : Tab garde son rôle (quitter le champ), il n'ouvre pas le magasin. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function PageHeader({ onEnter3D, onSimulate }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-[24px] leading-[1.3] font-semibold">
        Tendances d'arômes
      </h1>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={onEnter3D} className={BUTTON_SECONDARY}>
          Ouvrir la vue immersive
        </button>
        <button type="button" onClick={onSimulate} className={BUTTON_SECONDARY}>
          Simuler un arôme
        </button>
      </div>
    </div>
  );
}
