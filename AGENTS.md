# AGENTS.md

Consignes pour les agents IA (Claude Code, Codex…) qui travaillent sur ce dépôt. Le guide humain (installation, éditeurs, déploiement Cloud Run) est dans le [README](README.md) ; ce fichier dit **comment modifier le code sans rien casser ni laisser la doc en retard**.

## Le projet

Application du hackathon Givaudan : les tendances d'arômes de l'équipe Data/IA, dans un showroom 3D interne (React + three.js). Un front React + TypeScript + Tailwind sur Vite (`web/`), une API FastAPI + Python 3.13 (`api/`), PostgreSQL 17 (`db/`) et l'API de l'équipe Data/IA (image GHCR, dépôt Matcha-Data), le tout lancé avec Docker Compose.

```
navigateur ──► web (Vite, :5173) ──/api──► api (FastAPI, :3000) ──► db (PostgreSQL, :5433)
                                                │
                                                ├──► data (API Data/IA, image GHCR) ──► ollama (LLM)   (DATA_AI_URL renseignée)
                                                └──► CSV de repli et cache (api/app/data/)   (DATA_AI_URL vide, ou Data/IA coupée)
```

La documentation, les ADR et les commentaires sont en **français** : garde cette langue. Le code (noms, clés JSON du contrat v2) est en anglais, sauf les clés d'indicateurs de `core/indicators.py` (en français, [ADR 0017](docs/adr/0017-refacto-api-data-ia-v2.md)) : ne les traduis pas sans nouvel ADR.

## Où tu tournes

| Terminal                                        | Tu peux                                                    | Tu ne peux pas                                |
| ----------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------- |
| Dev container (`whoami` = `node`, `/workspace`) | `npm run …`, `uv run …` (dans `api/`), `git`, `gh`, `psql` | `docker`, `./setup.sh` (pas de socket Docker) |
| Machine hôte                                    | `./setup.sh`, `docker compose …`, `tofu …`, `gcloud …`     | —                                             |

Dans le dev container, ne tente pas de lancer Docker : demande à l'utilisateur la commande hôte (`docker compose restart api`, etc.).

## Décisions

Le cadre des agents (priorités, quel ADR lire, écarts avec les skills) est dans [ADR 0006](docs/adr/0006-cadre-agents-ia.md). L'essentiel :

- Priorité : ADR « acceptée » > ce fichier > skill > tes habitudes.
- Lis l'ADR concerné avant d'ajouter une dépendance ou de changer de composant.
- Ne contredis pas un ADR « acceptée ». Pour en changer : nouvel ADR « proposée » depuis [`0000-modele.md`](docs/adr/0000-modele.md), puis arrête-toi.

| Sujet                                                    | ADR                                                                                                                                            |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Couches de l'API, SQLAlchemy async, pas d'Alembic        | [0004](docs/adr/0004-backend-fastapi.md)                                                                                                       |
| Tests (3 niveaux, faux, fixtures)                        | [0003](docs/adr/0003-tests.md)                                                                                                                 |
| Front React + three.js impératif                         | [0007](docs/adr/0007-front-react.md)                                                                                                           |
| Rapport d'opportunité en PDF (fpdf2)                     | [0023](docs/adr/0023-rapport-opportunite-pdf.md)                                                                                               |
| Types du front générés depuis `openapi.yaml`             | [0012](docs/adr/0012-types-front-openapi.md)                                                                                                   |
| Tendances : Data/IA, CSV de repli, `origin`              | [0008](docs/adr/0008-source-tendances-repli.md)                                                                                                |
| Prévisions (cache) et IA générative (relais, sans cache) | [0014](docs/adr/0014-insight-ia-generative.md), [0016](docs/adr/0016-previsions-cache-ia-data.md)                                              |
| Contrat Data/IA v2 (ID entiers, anglais, erreurs)        | [0017](docs/adr/0017-refacto-api-data-ia-v2.md)                                                                                                |
| Image Data/IA tirée de GHCR, tag figé                    | [0015](docs/adr/0015-api-data-image-ghcr.md)                                                                                                   |
| Déploiement Cloud Run, Cloud SQL, OpenTofu, IAM, Ollama  | [0019](docs/adr/0019-deploiement-cloud-run.md), [0020](docs/adr/0020-cloud-sql-opentofu.md), [0021](docs/adr/0021-ollama-sidecar-cloud-run.md) |
| CI et sécurité                                           | [0005](docs/adr/0005-ci-securite.md)                                                                                                           |
| Retraits : questions IA, liens showroom, dashboard       | [0011](docs/adr/0011-retrait-questions-ia.md), [0018](docs/adr/0018-retrait-liens-showroom.md), [0022](docs/adr/0022-showroom-seule-vue.md)    |

## Règles de dev

- **DRY** : avant d'écrire une fonction, cherche un équivalent dans le code. Une logique répétée deux fois ou plus se factorise ; un type, une constante ou un schéma n'a qu'une seule source.
- **Clean code** : fonctions courtes, une seule responsabilité, noms explicites, pas de code mort.
- **SOLID**, si nécessaire et possible : les services dépendent d'interfaces (`Protocol` dans `app/services/ports.py`), pas d'implémentations ; on étend par une nouvelle implémentation plutôt qu'en modifiant du code stable.
- **Secrets** : jamais dans le code ni dans git. Tout passe par `api/.env` (ignoré) ; seul `api/.env.example` est commité, sans vraie valeur.

## L'API (`api/app/`)

Architecture en couches ([ADR 0004](docs/adr/0004-backend-fastapi.md)) :

| Couche                                       | Rôle                                                                                          |
| -------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `api/v1/endpoints/`                          | Routes minces : schéma en entrée → service → schéma en sortie.                                |
| `api/v1/router.py`                           | Regroupe les endpoints de la v1.                                                              |
| `api/deps.py`                                | Injection (`Depends`) : **seul** endroit qui choisit les implémentations.                     |
| `api/params.py`, `responses.py`, `errors.py` | Paramètres partagés, réponses d'erreur documentées, gestion des erreurs.                      |
| `services/`                                  | Logique métier ; ne dépend que des `Protocol` de `services/ports.py`.                         |
| `repositories/`                              | Requêtes SQL (SQLAlchemy async + asyncpg).                                                    |
| `clients/` (Data/IA)                         | Data/IA, CSV de repli / cache et bascule (`TrendSource` ADR 0008, `ForecastSource` ADR 0016). |
| `renderers/`, `assets/fonts/`                | Mise en page sans logique métier (`ReportRenderer` : PDF fpdf2, ADR 0023), police embarquée.  |
| `models/` / `schemas/`                       | Tables SQLAlchemy / entrées-sorties Pydantic.                                                 |
| `core/config.py`, `db/`                      | Configuration (`pydantic-settings`, lit `api/.env`), connexion.                               |

- Jamais de SQL ni de logique métier dans un endpoint.
- Le format des réponses Data/IA n'est connu que de `clients/data_trends.py` (tendances) et des schémas `schemas/forecast.py` / `ai.py` (prévisions et IA, contrat Data/IA v2, [ADR 0017](docs/adr/0017-refacto-api-data-ia-v2.md)) ; chaque réponse de données porte `origin` ([ADR 0008](docs/adr/0008-source-tendances-repli.md), [0016](docs/adr/0016-previsions-cache-ia-data.md)).
- Un arôme a un `id` **entier** (celui de Data/IA, aussi dans nos CSV) ; le `slug` n'est qu'un champ, jamais un paramètre de chemin.
- `openapi.yaml` se régénère avec `uv run python -m app.scripts.export_openapi` (contrôlé en CI).
- Une nouvelle version d'API se crée à côté (`api/v2/`), sans casser la v1.
- Le schéma de la base est dans `db/init/*.sql` (joué au premier démarrage seulement) ; pas d'Alembic.
- Dépendances avec `uv add` (dans `api/`) : commite `pyproject.toml` **et** `uv.lock`.
- Pour les conventions FastAPI (`Annotated`, types de retour, routers…), suis le skill `.agents/skills/fastapi`.

### Routes et sources de données

Toutes sous `/api/v1`. La colonne « Sans Data/IA » dit ce que la route fait quand `DATA_AI_URL` est vide ou que Data/IA ne répond pas.

| Domaine               | Routes                                                                                                                                                                                                         | Port (`ports.py`)                                                | `origin`                  | Sans Data/IA                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------- | -------------------------------------------- |
| Santé                 | `GET /health`                                                                                                                                                                                                  | `DatabaseProbe`, `DataStatusSource`                              | —                         | Data/IA `down` ou `non_configuree`           |
| Tendances             | `GET /trends`, `/trends/{trend_id}`, `/families`, `/product-types`, `/dashboard/summary`                                                                                                                       | `TrendSource`                                                    | `data_ai`, `csv_fallback` | CSV : `status`, `score`, `analysis` à `null` |
| Rapport               | `GET /report`, `/report/trends/{trend_id}`, `/report/model` ; `POST /report/issues`                                                                                                                            | `TrendSource`, `ModelMetricsSource`, `DataIssueRepository`       | idem                      | `/report/model` : `available: false`         |
| Simulation            | `POST /simulate`                                                                                                                                                                                               | `PerennitySimulator`                                             | —                         | `503`                                        |
| Prévisions            | `GET /trends/{trend_id}/forecast`, `/trends/{trend_id}/scenarios`, `/trends/{trend_id}/countries`, `/forecasts`, `/priorities`, `/regions/{region}/priorities`, `/signals`, `/diffusion/radar`, `/reliability` | `ForecastSource`                                                 | `data_ai`, `cache`        | Cache CSV (`api/app/data/cache/`)            |
| Rapport d'opportunité | `GET /trends/{trend_id}/opportunity-report` (PDF)                                                                                                                                                              | `TrendSource`, `ForecastSource`, `AiAssistant`, `ReportRenderer` | —                         | Prévision du cache, sans analyse IA          |
| IA                    | `GET /ai/health`, `/trends/{trend_id}/insight` ; `POST /ask`                                                                                                                                                   | `AiAssistant`                                                    | —                         | `503`, jamais de texte généré chez nous      |

La seule table métier est `data_issues` (`db/init/003-report-issues.sql`) ; tout le reste vient de Data/IA ou des CSV.

### Variables (`api/.env`, lues par `core/config.py`)

`DATABASE_URL`, `DATA_AI_URL` (défaut `http://data:8000`, vide = CSV seul), `DATA_AI_KEY` (en-tête `X-API-Key`), `DATA_AI_TIMEOUT_SECONDS` (5), `DATA_AI_LLM_TIMEOUT_SECONDS` (180, insight et ask uniquement). Une nouvelle variable : `core/config.py` + `api/.env.example` (sans vraie valeur) + tableau du README (section 6).

## Le front (`web/src/`)

React + Tailwind pour l'interface, three.js impératif pour la scène ([ADR 0007](docs/adr/0007-front-react.md)) :

| Dossier                 | Rôle                                                                                                                                                                                                                                                      |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/`           | Composants React, classes Tailwind ; jamais d'import de `three`.                                                                                                                                                                                          |
| `components/dashboard/` | Pièces partagées avec le showroom (nom historique) : `drawer/` (fiche complète d'un arôme), `assistant/` (chatbot `/ask`), `ui.ts` (classes), `states.tsx` (chargement, erreur).                                                                          |
| `atelier/`              | Le showroom : `AtelierApp` (état, clavier, fiche), `ShowroomStage` (canvas), `StageOverlays` (calques), `OpportunityPanel` (cartes), `ShowroomSidebar`, `lineup.ts` (ordre des arômes), `glass.ts` (DA sombre), `engine/` (gondole three.js, emballages). |
| `hooks/`                | Appels à l'API (`useApiResource`, `useTrendsApi`, `useAssistant`, `useSubmission` pour les actions à la demande), raccourcis clavier (`useWindowKey`).                                                                                                    |
| `engine/`               | Ancien moteur du magasin 3D : le showroom n'en réutilise que `loop.ts`, le type `CategoryId` (`experience.ts`), `scene/shared/` et des pièces d'emballage (`scene/products/models/`).                                                                     |
| `engine/scene/`         | Un dossier par élément de la scène, `index.ts` comme seule surface.                                                                                                                                                                                       |
| `api/`                  | Seul accès réseau : client `openapi-fetch`, types générés ([ADR 0012](docs/adr/0012-types-front-openapi.md)).                                                                                                                                             |
| `immersive/`            | Lien rayon → familles d'arômes (choix de l'emballage d'un arôme sans type de produit).                                                                                                                                                                    |
| `lib/`                  | Mise en forme partagée (nombres, dates, familles, pays, segments, origine des données).                                                                                                                                                                   |

- Types partagés du moteur : `engine/types.ts` ; outils canvas : `engine/scene/shared/canvas.ts`.
- Types de l'API : jamais écrits à la main. Après un changement de schéma Pydantic : `export_openapi`, puis `npm run gen:api` (contrôlé en CI). Les alias lisibles vont dans `api/types.ts`, les appels dans `api/endpoints.ts`.
- L'app n'a qu'une vue, le showroom 3D (`App.tsx` → `atelier/AtelierApp.tsx`, [ADR 0022](docs/adr/0022-showroom-seule-vue.md)) : vue d'ensemble d'une étagère, puis l'arôme cliqué au premier plan avec ses cartes. Plus de dashboard ni de liens showroom clients ([ADR 0018](docs/adr/0018-retrait-liens-showroom.md)).
- Jetons de la charte : `@theme` dans `index.css`, alignés sur `brand.ts` ; DA sombre du showroom dans `atelier/glass.ts` (menthe `#6CF5C8`, couleurs des niveaux) ; la fiche et l'assistant la reprennent via `components/dashboard/ui.ts`. Réutilise-les plutôt que d'écrire de nouvelles couleurs.
- Un texte IA s'affiche toujours avec sa provenance (`AiByline` : `generated_by`) et ses limites (`data_limitations`) ([ADR 0014](docs/adr/0014-insight-ia-generative.md)).

## Recettes

**Ajouter une route qui relaie Data/IA**

1. Schéma de la réponse dans `schemas/` (format Data/IA v2 conservé, champs absents du cache facultatifs).
2. Méthode sur le port concerné (`ForecastSource` ou `AiAssistant`) dans `services/ports.py`.
3. Implémentations : client Data/IA (`clients/data_forecasts.py`), cache (`clients/forecast_cache.py`) si la donnée existe en CSV, bascule (`clients/fallback.py`).
4. Endpoint dans `api/v1/endpoints/`, branché par `deps.py`, déclaré dans `router.py` si nouveau fichier.
5. Fixture enregistrée dans `tests/fixtures/data_ai/` (+ sa ligne dans son `README.md`), tests `unit/` du client et `api/` de la route.
6. `export_openapi`, `npm run gen:api`, puis la doc (voir plus bas).

**Ajouter une logique métier ou une table**

Service dans `services/` (dépend d'un `Protocol`), repository dans `repositories/`, modèle dans `models/`, SQL dans un nouveau `db/init/NNN-<nom>.sql` (numéro suivant le plus haut). Faux dans `tests/fakes.py`, test `unit/` du service, test `integration/` du repository. Rappelle à l'utilisateur que le SQL n'est joué qu'au premier démarrage de la base (README, « Réinitialiser la base »).

**Monter la version de l'API Data/IA**

1. Vérifie que le tag `vX.Y.Z` existe chez Matcha-Data (`git ls-remote --tags`).
2. Change le tag de l'image `data` dans `compose.yml`, et `data_image_tag` dans `infra/variables.tf` (l'image est copiée dans Artifact Registry : README §7, « Autres opérations »).
3. Remplace `docs/data/swagger-data/openapi.json` par leur `api/openapi.json`, puis `npx prettier --write` dessus.
4. Compare les deux contrats : un champ ajouté ou renommé se reporte dans `schemas/forecast.py` / `ai.py` (sinon Pydantic l'ignore en silence) ; réenregistre les fixtures touchées.
5. Mets à jour la version citée dans le README (sections 5 et 6) et l'ADR 0015 ; nouvel ADR si le contrat casse.

**Afficher une nouvelle donnée dans le front**

Appel dans `api/endpoints.ts` (typé par `schema.d.ts`), chargement par `useApiResource` (ou un hook dédié dans `hooks/`), composant dans le dossier de sa vue, états via `states.tsx`, libellés via `lib/format.ts`.

## Documentation à tenir à jour

Un changement n'est pas fini tant que sa doc ne l'est pas. Dans le même commit :

| Tu changes…                                       | Mets à jour                                                                                     |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Un schéma Pydantic, une route                     | `openapi.yaml`, `web/src/api/schema.d.ts` (générés) ; tableau des routes ci-dessus et README §1 |
| Une variable d'environnement                      | `api/.env.example`, README §6, `infra/run.tf` si la production en a besoin, ce fichier          |
| Un service Compose, un port, un tag d'image       | `compose.yml`, README §2 / §5 / §6, ADR concerné (0015 pour `data`)                             |
| Un dossier ou une couche                          | Tableaux de ce fichier et README §5                                                             |
| Un composant, une bibliothèque, une règle d'archi | Nouvel ADR (`proposée`), puis arrête-toi                                                        |
| Le format Data/IA                                 | `docs/data/swagger-data/openapi.json`, fixtures et leur `README.md`                             |

Règles des ADR :

- Numéro suivant le plus haut de `docs/adr/`, à partir de `0000-modele.md`, date `AAAA-MM-JJ`.
- Un ADR accepté ne se réécrit pas : un nouvel ADR le remplace (statut de l'ancien : `remplacée par [NNNN](…)`) ou le complète (`acceptée (complétée par [NNNN](…))`).
- Seules corrections permises dans un ancien ADR : un fait devenu faux (chemin, version, variable retirée), avec un renvoi vers l'ADR qui l'explique.
- Un `PLAN.md` de travail se supprime une fois le travail livré ; ce qui doit durer va dans un ADR ou le README.

## Tests

pytest, sur trois niveaux, dans `api/tests/` ([ADR 0003](docs/adr/0003-tests.md)) :

- `unit/` : services et clients, avec des faux (`tests/fakes.py`) ; un fichier `test_<module>.py` par module ;
- `api/` : les routes, dépendances remplacées par `app.dependency_overrides` (`tests/api/conftest.py`) ;
- `integration/` : les repositories sur un vrai PostgreSQL, sautés si `TEST_DATABASE_URL` n'est pas défini.

L'API Data/IA n'est jamais appelée en test : réponses réelles enregistrées dans `tests/fixtures/data_ai/` (identifiants : curry = 72, ube = 13). Toute nouvelle logique de service s'accompagne de ses tests. Le front n'a pas de tests automatisés : `npm run build -w web` (typecheck + build) sert de garde-fou.

## Pièges connus

- `db/init/*.sql` n'est joué qu'au **premier** démarrage : un nouveau fichier ne s'applique pas à une base existante.
- En production, l'API sert aussi le front (`app.frontend`, [ADR 0020](docs/adr/0020-cloud-sql-opentofu.md)) : toute route reste sous `/api`, sinon le front la masque. Le proxy de `vite.config.ts` ne sert qu'en dev.
- `infra/` : uniquement des liaisons IAM additives (`google_*_iam_member`), jamais `google_project_iam_policy` ni `_binding` (ils remplacent toute la politique du projet). `tofu apply` se lance depuis l'hôte, jamais en CI sans nouvel ADR.
- `insight` et `ask` passent par un LLM sur processeur (30 à 80 s) : ne les appelle pas en boucle, ne réduis pas `DATA_AI_LLM_TIMEOUT_SECONDS`.
- Un champ ajouté par Data/IA mais absent de nos schémas disparaît sans erreur : compare les contrats à chaque montée de version.
- Prettier vérifie aussi le Markdown et le JSON (`docs/`, ADR, fixtures) : lance `npm run format` après avoir édité la doc.
- Une règle ESLint qui gêne se désactive dans `eslint.config.mjs`, avec un commentaire qui la justifie.

## Commandes

Dans `api/` :

```bash
uv run ruff check                               # lint (--fix pour corriger)
uv run ruff format                              # formatage
uv run pytest                                   # tests
uv run python -m app.scripts.export_openapi     # régénère openapi.yaml (--check : vérifie seulement)
```

À la racine : `npm run lint` (ESLint), `npm run format:check` (Prettier, `npm run format` pour corriger), `npm run gen:api` (types du front depuis `openapi.yaml`), `npm run build` (typecheck + build du front). Le hook pre-commit (husky + lint-staged) lance ESLint, Prettier et ruff sur les fichiers indexés.

## Avant de rendre la main

La CI (`ci.yml`, `tests.yml`, `security.yml`) refait ces contrôles ; vérifie-les avant :

- [ ] `uv run ruff check`, `uv run ruff format --check`, `uv run pytest` passent dans `api/` ;
- [ ] `export_openapi --check` passe, et `npm run gen:api` ne modifie pas `schema.d.ts` ;
- [ ] `npm run lint`, `npm run format:check` et `npm run build` passent à la racine ;
- [ ] la doc du tableau « Documentation à tenir à jour » suit le changement ;
- [ ] aucun secret, aucun `.env` dans le diff.
