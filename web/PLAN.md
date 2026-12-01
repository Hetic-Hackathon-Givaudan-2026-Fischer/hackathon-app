# PLAN — dashboard : prévisions Data/IA + assistant IA

## Objectif

1. Page **Prévisions** (sidebar) : pays + segment, signaux du mois, tableau des priorités
   (Agir / Surveiller / Prudence / En recul), radar de diffusion. Clic sur un arôme → fiche.
2. **Fiche arôme** enrichie : action recommandée, courbe historique + prévision 12 mois (fourchette
   80 %), horizons 3/6/12, scénarios à 12 mois, explication IA générée à la demande.
3. **Assistant** : panneau ancré à droite, ouvert depuis la topbar, sur toutes les vues. `/ask` avec
   le LLM (~1 min, annulable) ou réponse calculée immédiate ; faits cités `[F1]` listés sous la
   réponse ; arômes cités → fiche. Historique de session seulement.

Charte inchangée : classes de `components/dashboard/ui.ts`, teinte `#008075`.

## Fichiers

| Couche     | Fichier                                                                                                   |
| ---------- | --------------------------------------------------------------------------------------------------------- |
| API        | `api/types.ts` (alias), `api/endpoints.ts` (appels)                                                       |
| Hooks      | `hooks/useTrendsApi.ts` (ressources), `hooks/useAssistant.ts` (conversation)                              |
| Libellés   | `lib/format.ts` (pays, segments, niveaux, variation signée)                                               |
| Shell      | `dashboard/Dashboard.tsx`, `Sidebar.tsx`, `Topbar.tsx`                                                    |
| Prévisions | `dashboard/forecasts/ForecastsPage.tsx`, `PriorityBoard.tsx`, `RadarTable.tsx`                            |
| Fiche      | `dashboard/drawer/ForecastSection.tsx`, `ForecastChart.tsx`, `ScenariosSection.tsx`, `InsightSection.tsx` |
| Assistant  | `dashboard/assistant/AssistantPanel.tsx`, `AssistantMessage.tsx`                                          |

## Ordre

API + hooks → page Prévisions → fiche → assistant → `typecheck`, `lint`, `format:check`, essai dans le navigateur.

Hors périmètre : `/reliability`, `/trends/{id}/countries`, `/regions/{region}/priorities`.
