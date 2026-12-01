# PLAN — dev/backend-integration : API Data/IA 1.5.0 + cache pré-calculé

## Objectif

1. `docker compose up` : Data/IA (GHCR) + Ollama (conteneur, `qwen2.5:1.5b`) démarrent ; l'API relaie tout Data/IA.
2. Nouvelles routes Prévisions relayées (format Data conservé) ; si Data/IA tombe ou `DATA_AI_URL` est vide,
   le backend sert le cache CSV `api/app/data/cache/` (`origin: "cache"`).
3. IA générative relayée sans cache : `/ai/health`, `/trends/{id}/insight`, `/ask` (503 sans Data/IA).

## Couches touchées

| Couche                | Fichier                                                                                                   |
| --------------------- | --------------------------------------------------------------------------------------------------------- |
| Schémas (format Data) | `app/schemas/forecast.py`, `app/schemas/ai.py` (nouveaux)                                                 |
| Ports                 | `app/services/ports.py` : `ForecastSource`, `AiAssistant`, `Origin` + `cache`                             |
| Clients               | `app/clients/data_forecasts.py` (Data/IA), `app/clients/forecast_cache.py` (CSV), `fallback.py` (bascule) |
| Transport             | `app/clients/data_ai_http.py` : délai par appel en POST                                                   |
| Config / DI           | `app/core/config.py` (délai LLM), `app/api/deps.py`                                                       |
| Routes                | `app/api/v1/endpoints/forecasts.py`, `ai.py`, `router.py`                                                 |
| Infra                 | `compose.yml` (ollama, ollama-pull), `api/.env.example`                                                   |
| Docs                  | ADR 0016, `AGENTS.md` (schéma), `openapi.yaml`, `web/src/api/schema.d.ts` (générés)                       |
| Tests                 | fixtures `tests/fixtures/data_ai/*.json` (réponses réelles), unit cache/client/fallback, api routes       |

## Ordre

schémas → ports → clients → deps → routes → tests → openapi/gen:api → compose → vérification `docker compose up`.

## Hors périmètre

Front (dont `observatoire/` de Matcha-Data), `packet`, `calendrier.csv` / `cycle_de_vie.csv` (aucune route Data).

---

## Refacto Data/IA — audit du 2026-12-01

Décisions : [ADR 0017](docs/adr/0017-refacto-api-data-ia-v2.md) (ID entier, clés en anglais, v2 qui remplace v1,
base Supabase hors périmètre : l'API ne lit que des fichiers).

Audit du code Matcha-Data (`src/flavortrends/api.py`, `outlook.py`, `actions.py`, `segments.py`, `taxonomy/`,
`migrations/`) et de ce que notre API en reprend. Chaque point a été reproduit sur l'API live (image GHCR
`2e89c60`) quand c'est une route. Priorité : **P0** = trompe l'utilisateur ou bloque la prod, **P1** = contrat
incohérent, **P2** = dette.

Repère : **[Data]** à corriger dans Matcha-Data, **[Nous]** dans hackathon-app (souvent hérité de Data).

### A. Identifiants (P0)

| #   | Constat                                                                                                                                                                                                                                                                          | Où                                                                              | Correctif proposé                                                                                                                                          |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | L'« identifiant » d'un arôme est un slug anglais (`blueberry`, `dragon_fruit`), pas un ID. `GET /trends/15/forecast` ou `/trends/Myrtille/forecast` → 404. Rien dans l'API ne dit qu'il faut un slug.                                                                            | [Data] `core.flavor.flavor_id text PRIMARY KEY`, toutes les routes `{trend_id}` | Ajouter un vrai ID (entier stable, colonne `id` dans `taxonomy/flavors.csv` + `core.flavor`), exposé en `id` ; le slug devient `slug`. Routes `/{id:int}`. |
| A2  | Le slug sert de clé partout : FK `core.reddit_daily`, `core.alias`, fonction Supabase `ingest_reddit_daily`, Devvit, CSV, fichiers `mirofish_packets/{slug}.md`, `scenarios/{geo}__{slug}.json`. Renommer un arôme casse tout.                                                   | [Data] migrations 002, 009, 010 ; data/sample                                   | Migration : `id` surrogate en PK, slug en `UNIQUE`, FK vers `id`. Fichiers nommés par `id`.                                                                |
| A3  | Un même concept porte 5 noms : `trend_id` (/trends, /insight, chemins), `flavor_id` (prévisions, taxonomie, CSV cache), `arome_id` (notre CSV `mS#arome_id`), `id` (notre `TrendRecord`), `pitaya` dans l'exemple d'erreur Swagger alors que c'est le **nom** de `dragon_fruit`. | [Data] api.py, outlook.py ; [Nous] csv_trends.py, ports.py, schemas             | Un seul nom : `id` (et `slug` si gardé). Même nom dans chemins, réponses, CSV.                                                                             |
| A4  | Notre API reprend le slug comme ID (`GET /api/v1/trends/{trend_id}`, `/report/trends/{trend_id}`, les 4 nouvelles routes `/trends/{trend_id}/…`) et le front l'utilise (`web/src/api/endpoints.ts`, `shelfStock.ts`).                                                            | [Nous]                                                                          | Suivre A1 : `id` entier dans nos routes et nos schémas ; le front lit `id`.                                                                                |
| A5  | Mes nouvelles routes Prévisions (ce PR) gardent le format Data « tel quel » : chemin `{trend_id}`, réponse `flavor_id`. J'ai donc importé A3 dans notre contrat.                                                                                                                 | [Nous] schemas/forecast.py, endpoints/forecasts.py                              | Revoir la décision « champs Data tels quels » (ADR 0016) une fois A1 tranché : notre contrat normalisé, Data traduit dans le client.                       |

### B. Erreurs trompeuses (P0)

| #   | Constat                                                                                                                                                                                           | Où                                                                                       | Correctif proposé                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | Arôme **inexistant** → `404 "Pas de prévision pour 15 / WORLD (volume de recherche trop faible dans ce pays)"`. Le message affirme que l'arôme existe. Même chose sur `/scenarios`, `/countries`. | [Data] `api._outlook` ; [Nous] relayé tel quel, et même message dans `forecast_cache.py` | Deux cas distincts : `404 "Arôme inconnu"` ; arôme connu sans prévision → `404` avec un code d'erreur (`no_forecast_for_country`) ou `200` avec `data: null`. |
| B2  | `_outlook` transforme **toute** `KeyError` en 404 « volume trop faible » : un bug interne (clé manquante dans un JSON) devient un faux 404 au lieu d'une 500.                                     | [Data] api.py `_outlook`                                                                 | Lever une exception métier dédiée (`NoForecast`) ; laisser les `KeyError` remonter en 500.                                                                    |
| B3  | Incohérence pays sans données : `/forecasts?geo=X` → `200 []`, `/priorities?geo=X` → `404`, `/signals?geo=X` → `404`.                                                                             | [Data] outlook.py                                                                        | Même règle partout (liste vide ou 404, au choix, mais une seule).                                                                                             |
| B4  | Les erreurs n'ont qu'un texte libre en français (`detail`) : impossible pour un front de distinguer les cas sans parser la phrase.                                                                | [Data] ; [Nous] `ErrorRead`                                                              | Ajouter un `code` stable (`flavor_not_found`, `no_forecast`, `data_missing`) à côté de `detail`.                                                              |

### C. Même concept, plusieurs noms ou vocabulaires (P1)

| #   | Constat                                                                                                                                                                                                                                                         | Où                                                            | Correctif proposé                                                      |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------- |
| C1  | Nom de l'arôme : `aroma_name` / `aroma_name_en` (API), `name_fr` / `name_en` (taxonomie, DB), `arome` / `arome_en` (CSV cache), `nom` (export site), `name` / `name_en` (nous).                                                                                 | [Data] [Nous]                                                 | `name_fr`, `name_en` partout.                                          |
| C2  | Clés françaises et anglaises mélangées dans une même réponse : `flavor_id`, `aroma_name`, `generated_by` à côté de `donnees_jusqu_a`, `fourchette_80`, `niveau`, `libelle`, `essais`, `secondes`, `faits`.                                                      | [Data] api.py                                                 | Une langue pour les clés (anglais), le français dans les libellés.     |
| C3  | Trois échelles de confiance : `scores.confidence_level` = `haute/moyenne/basse` ; `/ai/indicators.confidence_level` = `high/medium/low` (même nom de champ !) ; prévisions `confiance` = `très sûre/sûre/incertaine`.                                           | [Data] api.py, analyst.py, outlook.py                         | Un seul enum (`high/medium/low`) + libellé.                            |
| C4  | Quatre vocabulaires de verdict : `v1_rule_verdict` = `buzz/perenne` ; `/simulate.verdict` = `durable/buzz probable/incertain` ; `durabilite.verdict` = `durable/buzz/incertain` ; `status_label` = phrases libres (`En hausse : probablement passager (buzz)`). | [Data]                                                        | Un enum `durable/buzz/uncertain`, libellés à part.                     |
| C5  | Statut d'un arôme en double : `status_label` (phrase française libre, 5 valeurs) et `trend_status` (enum anglais, 7 valeurs) calculés différemment. Notre filtre `status` porte sur la phrase exacte.                                                           | [Data] ; [Nous] `TrendRecord.status`, `TrendListQuery.status` | Un enum `status` + `status_label` d'affichage ; filtrer sur l'enum.    |
| C6  | Moment du verdict écrit de 3 façons : `avis` = `à +6 mois`, `horizon_fiabilite` = `6 mois après l'alerte`, CSV fiabilité `detail` = `6 mois après l'alerte` / `à l'alerte` (le cache doit traduire, cf. `VERDICT_DETAIL`).                                      | [Data] outlook.py, actions.py, exports                        | Entier `months_after_alert` (0, 3, 6).                                 |
| C7  | Horizons en texte : `"3 mois"`, `"6 mois"`, `"12 mois"` (valeurs d'enum et paramètre d'URL `horizon=3 mois`).                                                                                                                                                   | [Data]                                                        | Entier `horizon_months` (3, 6, 12).                                    |
| C8  | Enums avec accents et espaces dans les URL : `confidence=très sûre`, `horizon=3 mois` (encodés `tr%C3%A8s+s%C3%BBre`).                                                                                                                                          | [Data] ; [Nous] relayés                                       | Codes ASCII (`very_sure`…) ou entiers.                                 |
| C9  | Direction « non tranchée » = `null` dans l'API mais `"non tranchée"` dans les CSV exportés.                                                                                                                                                                     | [Data] export CSV                                             | Même valeur partout (`null` ou `undecided`).                           |
| C10 | Casse des codes mélangée : types de produit en kebab (`desserts-lactes`), segments/familles en snake (`fruits_exotiques`), segment `sale` = « salé » sans accent ; `vegetal` est à la fois une famille et un type de produit.                                   | [Data] product_types.py, segments.py, taxonomie               | Une convention (snake_case) ; codes distincts entre familles et types. |
| C11 | `geo` : `WORLD` mélangé aux codes ISO 3166 ; `geo_label` = `monde` en minuscule contre `France`.                                                                                                                                                                | [Data] outlook.py                                             | `geo = null` ou `"world"` documenté ; libellés capitalisés.            |
| C12 | `/trends` paramètre `category` filtre en fait les **types de produit** ; `category_3d_aisle` duplique `product_types[0].label`.                                                                                                                                 | [Data] api.py                                                 | Paramètre `product_type` ; supprimer le doublon.                       |

### D. Unités et formats (P1)

| #   | Constat                                                                                                                                                                                                        | Où                                    | Correctif proposé                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ----------------------------------------------------- |
| D1  | Croissance en % (`search_growth_13w_pct` = 3.8 → +3,8 %, `growth_rate`) et en ratio (`evolution` = 0.66 → +66 %, `/simulate.croissance_13s` = 0.45 → +45 %).                                                   | [Data]                                | Ratio partout (0.038), unité dans le nom ou la doc.   |
| D2  | Probabilité en entier 0-100 (`v2_perennity_score`, `perennity_score_v2`) et en flottant 0-1 (`probabilite_durable`, `v2_probability_perenne`). Même nom inversé : `v2_perennity_score` / `perennity_score_v2`. | [Data]                                | Flottant 0-1, un seul nom.                            |
| D3  | Dates : ISO datetime (`generated_at`), ISO date (`week`), mois `"2026-03"` (`hausse_depuis`, `decollage_mois`, `donnees_jusqu_a`).                                                                             | [Data]                                | ISO 8601 partout (`2026-03-01` + précision indiquée). |
| D4  | Chiffres arrondis différemment selon la source : API 3 décimales, CSV cache 4 décimales pour certaines parts (0.00026 → 0.0003).                                                                               | [Data] export                         | Mêmes arrondis (ou aucun).                            |
| D5  | Champs morts ou constants servis à chaque arôme : `mirofish_simulation_score` (toujours null), `popularity_vs_vanilla` (« obsolète »), `data_origin: "reel"` (constant), bloc `mirofish`.                      | [Data]                                | Retirer.                                              |
| D6  | `/simulate` accepte `popularite_vs_ancre` et `produits_marche` documentés « non utilisés par V2 » ; notre calculatrice les expose quand même à l'utilisateur (`SimulationCreate`).                             | [Data] ; [Nous] schemas/simulation.py | Retirer des deux côtés.                               |

### E. Logique des routes (P1)

| #   | Constat                                                                                                                                          | Où                   | Correctif proposé                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- | -------------------------------------------------------------------------- |
| E1  | Filtres par **sous-chaîne** sur des libellés : `/trends?category=s` → 102/102 arômes, `/trends?status=e` → 102/102.                              | [Data] `list_trends` | Égalité stricte sur des codes (enum).                                      |
| E2  | `GET /ai/health` a un effet de bord : charge le modèle en mémoire (`analyst.warm()`).                                                            | [Data]               | Route dédiée `POST /ai/warmup`, ou préchargement au démarrage.             |
| E3  | `GET /trends/{id}/insight?refresh=true` lance une génération LLM de 20 à 80 s sur un GET, sans authentification : un script peut saturer le CPU. | [Data]               | Génération en `POST`, protégée ; GET = lecture du cache seulement.         |
| E4  | `/regions/{region}/priorities` : 2 à 3 s, car il recalcule une fiche complète (courbe comprise) par pays × arôme ; `/priorities` fait de même.   | [Data] outlook.py    | Ne calculer que le niveau d'action (ce que fait déjà notre cache : 15 ms). |
| E5  | `/ask` : doc « 2 essais ou 22 s », mesuré 48 s au premier appel (chargement du modèle non compté dans le budget).                                | [Data] assistant.py  | Budget mesuré du début de la requête ; doc alignée.                        |
| E6  | La liste des 16 pays est recopiée dans l'API, `outlook.GEO_LABELS`, `segments.REGIONS`, `actions.LAUNCH_GEOS` (4 sources).                       | [Data]               | Une table pays (comme `pays.csv`).                                         |

### F. Sécurité / exploitation

| #   | Constat                                                                                                                                                                                                      | Où            | Correctif proposé                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- | ----------------------------------------------------------------- |
| F1  | Aucune authentification ; notre backend envoie `X-API-Key` mais Data ne la vérifie pas. CORS `allow_origins=["*"]`.                                                                                          | [Data] api.py | Vérifier `X-API-Key` (secret en `.env`) ; CORS limité au front.   |
| F2  | `/trends/{trend_id}/packet` lit `SAMPLE/mirofish_packets/{trend_id}.md` avec la valeur du chemin, sans la comparer à la liste des arômes. Pas exploitable tel quel (Starlette refuse les `/`), mais fragile. | [Data] api.py | Chercher l'arôme dans la liste d'abord, puis le fichier par `id`. |
| F3  | Aucun secret en dur trouvé (grep clés/jetons/mots de passe sur tout le dépôt).                                                                                                                               | —             | RAS.                                                              |

### G. Données et fraîcheur (P1)

| #   | Constat                                                                                                                                                             | Où                        | Correctif proposé                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | -------------------------------------------------------------------- |
| G1  | Doc : « données recalculées chaque nuit (3 h) ». Dans l'image GHCR, `data/sample` est figé au build (`generated_at` = 2026-11-23) et `lru_cache` n'est jamais vidé. | [Data] Dockerfile, api.py | Doc exacte, ou volume de données + rechargement.                     |
| G2  | 102 arômes dans `/trends`, 85 prévus au monde : 17 arômes réels répondent le même 404 qu'un arôme inexistant (voir B1).                                             | [Data]                    | Couvert par B1.                                                      |
| G3  | Notre cache n'a pas de date (`data_date: null`) : l'export CSV ne la porte pas.                                                                                     | [Data] export ; [Nous]    | Ajouter `generated_at` à l'export (ex. `pays.csv` ou un `meta.csv`). |

### H. Code Data (P2)

| #   | Constat                                                                                                                                                          | Correctif proposé                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| H1  | `api.py` : ~950 lignes, schémas + routes + doc d'erreurs + handlers dans un seul fichier ; imports dans chaque route (`from . import outlook`).                  | Routers par domaine, schémas à part.    |
| H2  | Modules nommés par version de modèle : `spike2.py`, `v3.py`, `v4.py`.                                                                                            | Nommer par rôle (`durability.py`…).     |
| H3  | Réponses en `dict` construits à la main, schémas Pydantic « pour la doc seulement » (« ne filtrent pas ») : une réponse peut diverger de son schéma sans erreur. | `response_model` réel sur chaque route. |
| H4  | Types libres : `chiffres: dict`, `preuves: dict`, `interpretation: dict`, `/reliability` sans schéma.                                                            | Modèles typés.                          |

### I. Pipeline Data (hors API) — audit du 2026-12-01

Les ~37 modules hors `api/` sont le **pipeline hors ligne** (commandes `flavortrends <cmd>` : collecte, nettoyage,
entraînement V2/V3/V4, prévisions, exports de l'observatoire, pré-génération IA). Ils écrivent dans `data/sample`,
que l'API lit. Ce ne sont ni des doublons de l'API ni des routes à ajouter : jobs longs, torch/Chronos, Supabase et
secrets, lancés la nuit ou chaque mois. L'API n'en importe que `outlook`, `analyst`, `assistant`, `spike2`
(`predict_proba`), `product_types`, `taxonomy`, `config`.

| #   | Constat                                                                                                                                                                                            | Correctif proposé                                      |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| I1  | `_pct` défini 5 fois avec 4 comportements (entrée en % ou en ratio, `"inconnu"` ou `"n.d."`, arrondis différents) : `analyst`, `actions`, `exports`, `quality`, `scenarios`. Cause de D1.          | Un module `formatting.py` (pourcentages, parts).       |
| I2  | `_share` défini 2 fois (`assistant`, `actions`), gestion de `None` différente.                                                                                                                     | Idem I1.                                               |
| I3  | Pays listés dans 6 modules : `outlook.GEO_LABELS`, `segments.REGIONS`, `actions.LAUNCH_GEOS`, `history.COUNTRIES`, `llmjob.GEOS`, `launches.OFF_COUNTRIES` (complète E6).                          | Un module `geo.py` (code, libellé, région, codes OFF). |
| I4  | `norm` défini 2 fois (`assistant`, `discovery`) : différence **voulue** (`discovery` garde le japonais, le coréen…). Duplication accidentelle, à signaler, pas à fusionner.                        | Renommer `norm_cjk` dans `discovery`.                  |
| I5  | `spike2` (V2), `v3`, `v4` : pas des doublons, une filiation (V2 sert encore `/simulate` et les scores ; V4 réutilise les variables et la validation de V3). Seul le nommage par version gêne (H2). | Renommer plus tard, par rôle.                          |
| I6  | `cli.py` : 1 504 lignes, 40 commandes dans un fichier.                                                                                                                                             | Un module par groupe de commandes.                     |

### Ordre du refacto

1. Matcha-Data (branche `refacto/api-v2`) : `id` dans `taxonomy/flavors.csv`, package `api/` (schémas v2, erreurs,
   routes), corrections B2/E4, sécurité, tests, `observatoire/app.js`, Swagger.
   Architecture du package `flavortrends/api/`, calquée sur la nôtre (couches, injection, `Protocol`) :
   `core/` (réglages, erreurs, vocabulaire) → `schemas/` (contrat v2) → `repositories/` (fichiers publiés,
   identifiants) → `services/` (logique + traduction interne → contrat, ne dépend que de `services/ports.py`) →
   `v2/` (`router.py`, `deps.py` seul endroit qui câble, `endpoints/` minces). Les modules de calcul
   (`outlook`, `analyst`, `assistant`, `spike2`) et le pipeline restent tels quels.
2. hackathon-app : clients et schémas v2, `id` entier dans nos routes et CSV, compose figé sur `2.0.0`, tests, OpenAPI.
   **Fait le 2026-12-01** : `/api/v2` partout, `TrendRecord.id` entier + `slug` (`TrendId` partagé, `api/params.py`),
   `code` pour les types de produit, schémas Prévisions/IA = contrat v2, cache CSV au contrat v2 (comparé route par route
   à l'image : seuls diffèrent les champs absents des CSV), fixtures réenregistrées, `data_issues.trend_id` en INTEGER,
   front adapté (ID numériques, simulation à 4 variables, libellés de verdict/confiance).
   Bug corrigé des deux côtés : `horizon_months` (`Literal[3, 6, 12]`) refusait `"3"` en paramètre d'URL
   (`BeforeValidator(int)`) ; `/forecasts` v2 répondait 422 à tout.
   Reste chez Data : `post_test_verification` garde des clés françaises ; la `note` de `/simulate` cite encore MiroFish.
