# 0017. Refondre le contrat de l'API Data/IA en v2 : ID entiers, anglais, erreurs typées

- Statut : acceptée
- Date : 2026-12-01
- Décideurs : Arnaud Fischer

## Contexte

L'audit de l'API Data/IA 1.5.0 (dépôt Matcha-Data), consigné dans la section « Refacto Data/IA » de `PLAN.md` (retiré depuis ; voir le commit `34c24e3`), relève une quarantaine d'incohérences qui atteindraient la production à travers notre API. Les plus graves :

- L'« identifiant » d'un arôme est un slug anglais (`blueberry`, `dragon_fruit`). Le même concept porte cinq noms (`trend_id`, `flavor_id`, `arome_id`, `id`, et `pitaya`, qui est en fait un _name_).
- Un arôme inexistant (`/trends/15/forecast`) répond « Pas de prévision… volume de recherche trop faible ». Toute `KeyError` interne devient ce même faux 404.
- Les clés JSON mélangent français et anglais. Il existe trois échelles de confiance et quatre vocabulaires de verdict. La croissance est tantôt en %, tantôt en ratio. Les horizons sont du texte (`"3 mois"`). Les filtres cherchent une sous-chaîne (`?category=s` → 102/102).
- Il n'y a aucune authentification (CORS `*`) et un GET peut lancer jusqu'à 80 s de calcul LLM.

Faits qui délimitent le travail :

- L'API Data/IA ne lit que des fichiers (`data/sample/`, `taxonomy/`), jamais leur base Supabase. Celle-ci ne sert qu'à la collecte, hors production.
- La production est hackathon-app. L'API Data/IA a deux consommateurs : notre backend (toutes les routes) et leur `observatoire/` (`/ai/health` et `/ask` seulement, le reste en JSON statiques).

## Options

1. Corriger seulement chez nous : notre client traduit et masque. La dette reste chez Data, et leur Swagger reste trompeur.
2. v2 à côté de la v1 chez Data : deux contrats à maintenir pour deux consommateurs connus.
3. Une v2 qui remplace la v1, avec ses deux consommateurs mis à jour dans la même livraison.

## Décision

Option 3. Règles :

**Périmètre**
Le contrat HTTP de l'API Data/IA, son Swagger et ses appelants (notre backend, `observatoire/app.js`). Hors périmètre : la base Supabase, la collecte, le pipeline de calcul, Devvit, les JSON statiques de l'observatoire. Les modules de calcul (`outlook`, `actions`, `analyst`, `assistant`…) gardent leurs dictionnaires internes. Seule exception : les bugs relevés (B2, E4). La traduction vers le contrat se fait **dans la couche API**, avec un `response_model` réel sur chaque route (H3).

**Identifiants**

- Un `id` est un entier stable. Il est attribué dans `taxonomy/flavors.csv` (nouvelle colonne `id`, numéros dans l'ordre actuel du fichier). Il n'est jamais réutilisé et un nouvel arôme prend `max + 1`.
- Le slug reste un champ (`slug`), jamais un paramètre de chemin.
- Ressource `flavors` : `GET /api/v2/flavors/{id}`. Un objet qui désigne un arôme porte `flavor_id` (entier).
- Une valeur d'énumération n'est pas un id : elle s'appelle `code` (types de produit, segments, familles, régions, pays).

**Nommage**

- Clés en anglais `snake_case`.
- Codes d'enum en anglais ASCII, sans espace ni accent.
- Le français reste dans les libellés (`*_label`) et les textes.
- Un concept = un nom = un vocabulaire :

| Concept         | v1 (exemples)                                                               | v2                                                                |
| --------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Arôme           | `trend_id`, `flavor_id` (slug), `aroma_name`, `aroma_name_en`               | `id` / `flavor_id` (entier), `slug`, `name_fr`, `name_en`         |
| Confiance       | `haute/moyenne/basse`, `high/medium/low`, `très sûre/sûre/incertaine`       | `confidence`: `high/medium/low`                                   |
| Verdict         | `buzz/perenne`, `durable/buzz probable/incertain`, `durable/buzz/incertain` | `verdict`: `durable/buzz/uncertain`                               |
| Direction       | `hausse/baisse`, `null` (API) ou `"non tranchée"` (CSV)                     | `direction`: `up/down/null`                                       |
| Horizon         | `"3 mois"`, `"à +6 mois"`, `"6 mois après l'alerte"`                        | `horizon_months`, `months_after_alert` (entiers)                  |
| Niveau d'action | `agir/surveiller/prudence/recul/neutre`                                     | `level`: `act/watch/caution/decline/neutral` + `label`            |
| Statut          | `status_label` (phrase) et `trend_status` (enum) sous le même mot           | `status` (code) + `status_label` ; `momentum` (ex-`trend_status`) |
| Croissance      | `search_growth_13w_pct` (%) et `evolution` (ratio)                          | ratio partout (`0.12` = +12 %), sans `_pct`                       |
| Probabilité     | `v2_perennity_score` (0-100), `probabilite_durable` (0-1)                   | `durable_probability` (0-1)                                       |
| Mois            | `hausse_depuis`, `decollage_mois`, `donnees_jusqu_a`                        | suffixe `_month`, format ISO `YYYY-MM`                            |

**Erreurs.**

- Format unique : `{"detail": "<phrase>", "code": "<code>"}`.
- Codes : `flavor_not_found` (404, arôme inconnu), `no_forecast` (404, arôme connu sans prévision dans ce pays, ou pays sans données, sur **toutes** les routes), `data_missing` (503), `unauthorized` (401), `internal_error` (500).
- Une `KeyError` interne est une 500, jamais un 404.
- Les 422 restent ceux de FastAPI.

**Routes.**

- Mêmes fonctions qu'en v1, préfixe `/api/v2`, ressource `flavors`.
- Filtres en égalité stricte sur des codes (`product_type`, `status`).
- `GET /ai/health` est sans effet de bord ; le préchargement du modèle passe par `POST /ai/warmup`.
- `GET /flavors/{id}/insight` perd `refresh`.
- `/simulate` perd ses deux champs inutilisés.
- Les champs morts disparaissent : `mirofish_simulation_score`, `popularity_vs_vanilla`, `data_origin`, `category_3d_aisle`, bloc `mirofish`.

**Sécurité.**

- Clé `X-API-Key` vérifiée si `API_KEY` est définie (vide = accès libre en local).
- CORS limité à `CORS_ORIGINS`.
- `/packet` cherche l'arôme par `id` avant de lire un fichier.

**Livraison.**

- Matcha-Data publie l'image `2.0.0` (tag git `v2.0.0`). Depuis : `2.1.0`, rétrocompatible (`interpretation.horizon` facultatif dans `POST /ask`), voir `docs/API.md` de Matcha-Data.
- Notre `compose.yml` fige ce tag au lieu de `:latest` : un push sur leur `main` ne change plus notre prod.
- Notre backend et `observatoire/app.js` passent en v2 dans la même livraison.
- Contrat de référence : `docs/data/swagger-data/openapi.json`, régénéré depuis la v2.

**Chez nous.**

- Nos schémas Prévisions et IA (ADR 0016) suivent le format v2, en anglais.
- `TrendRecord.id` devient l'entier Data/IA, avec un `slug` ; nos routes `/trends/{trend_id}` prennent cet entier.
- Les CSV de repli et de cache reçoivent une colonne `id`.
- Notre v1 n'a qu'un consommateur, notre front, livré en même temps. On la modifie donc en place : exception assumée à la règle « nouvelle version à côté » (AGENTS.md).

## Conséquences

- Positives :
  - un identifiant sans ambiguïté et un vocabulaire par concept ;
  - des erreurs que le front peut distinguer sans lire la phrase ;
  - un contrat vérifié par les `response_model` ;
  - une prod protégée des pushs de Data/IA (tag figé).
- Négatives, à accepter :
  - une centaine de champs renommés chez Data/IA et chez nous ;
  - l'équipe Data/IA doit adopter le nouveau contrat ;
  - les clés françaises de nos indicateurs (`recherche_croissance_13s_pct`…, `core/indicators.py`) restent en v1 pour l'instant.
- À revoir si :
  - un nouveau consommateur de l'API Data/IA apparaît (versionner à côté plutôt que remplacer) ;
  - on traduit aussi les clés de nos indicateurs.
