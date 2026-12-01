# 0016. Relayer les prévisions et l'IA de Data/IA 1.5.0, avec un cache pré-calculé

- Statut : acceptée (complétée par [0017](0017-refacto-api-data-ia-v2.md) : contrat v2)
- Date : 2026-12-01
- Décideurs : Arnaud Fischer

## Contexte

L'API Data/IA passe en 1.5.0 : 9 routes « Prévisions » (prévision 3/6/12 mois, classements, scénarios, radar de diffusion, niveaux d'action par pays et par région, signaux du mois, un arôme dans tous les pays, fiabilité mesurée) et 3 routes d'IA générative (`/ai/health`, `/trends/{id}/insight`, `POST /ask`), rédigées par un LLM local (Ollama). Toutes les prévisions sont pré-calculées chez Data/IA ; l'équipe Data/IA a exporté ces résultats en CSV (`api/app/data/cache/`). En production (Vercel, [ADR 0013](0013-deploiement-vercel.md)), aucun conteneur Data/IA ne tourne.

## Options

1. Relayer seulement : rien quand Data/IA est coupée, rien en production.
2. Relayer, avec les CSV comme cache de repli (même principe que l'[ADR 0008](0008-source-tendances-repli.md)).
3. Servir toujours les CSV : réponses figées jusqu'au prochain export.

## Décision

Option 2, avec ces règles :

- **Format Data/IA conservé** (contrat v2 en anglais depuis l'[ADR 0017](0017-refacto-api-data-ia-v2.md)) dans `app/schemas/forecast.py` et `ai.py` : Data/IA et cache produisent la même forme. Les champs absents des CSV (preuves, faits donnés au LLM, parts de segment, période des produits) sont facultatifs, `null` en repli.
- Prévisions : `ForecastSource` (`services/ports.py`) ; `DataTeamForecastSource` (`clients/data_forecasts.py`, réponses validées par les schémas) ; `CacheForecastSource` (`clients/forecast_cache.py`, CSV lus une fois) ; `FallbackForecastSource` (`clients/fallback.py`). Mêmes règles de bascule que l'ADR 0008. Réponse : `{origin, data_date, data}`, `origin` = `data_ai` ou `cache`.
- Relais purs, sans logique métier : les routes dépendent du port, sans service.
- `GET /reliability` : typé (`Reliability`) ; le cache le rebâtit depuis `fiabilite.csv`, sans AUC, couverture ni marges (absentes des CSV).
- IA générative : `AiAssistant`, relais sans cache (option 2 de l'[ADR 0014](0014-insight-ia-generative.md), étendue à `/ask` et `/ai/health`). Sans Data/IA : `503`. Délai propre `DATA_AI_LLM_TIMEOUT_SECONDS` (180 s, au-delà du `LLM_TIMEOUT` de Data/IA : elle répond toujours, au pire avec un texte calculé).
- Ollama tourne dans Compose (services `ollama` et `ollama-pull`, modèle `qwen2.5:1.5b`, volume `ollama`), sans port publié. Remplace la règle « pas d'Ollama » de l'[ADR 0011](0011-retrait-questions-ia.md) et la consigne « Ollama sur la machine hôte » de l'[ADR 0015](0015-api-data-image-ghcr.md). Rien n'est stocké chez nous (pas de table `questions`).
- `calendrier.csv` et `cycle_de_vie.csv` n'ont pas de route Data/IA : gardés pour le front, non lus par l'API.

## Conséquences

- Positives : prévisions servies en production et quand Data/IA tombe ; un seul format pour le front ; IA prête après `docker compose up`, sans rien installer.
- Négatives, à accepter : le cache date de son export (`data_date: null`) ; premier `docker compose up` : ~1 Go de modèle à télécharger ; premier texte IA lent (30 à 80 s sur processeur).
- À revoir si : Data/IA change de format (réenregistrer les fixtures, adapter `data_forecasts.py`) ; les CSV sont réexportés (aucun code à changer si les colonnes restent, `id` compris).
