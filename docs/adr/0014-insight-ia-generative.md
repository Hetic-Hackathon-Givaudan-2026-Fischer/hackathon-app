# 0014. Relayer l'explication rédigée par l'IA Data/IA (insight)

- Statut : acceptée (complétée par [0016](0016-previsions-cache-ia-data.md) et [0017](0017-refacto-api-data-ia-v2.md))
- Date : 2026-11-12
- Décideurs : Arnaud Fischer

## Contexte

Le Swagger Data/IA 1.2.0 ajoute `GET /api/v1/trends/{trend_id}/insight` : une explication métier d'un arôme (résumé, moteurs, opportunité, recommandation), rédigée par un LLM local (Ollama) chez Data/IA. Chiffres et statut sont calculés en Python ; seul le texte vient du LLM. Première génération : 20 à 60 s, puis cache. Ollama coupé : texte modèle (`generated_by: fallback`). L'[ADR 0011](0011-retrait-questions-ia.md) impose un nouvel ADR pour toute fonction d'IA générative.

## Options

1. Ne pas relayer : aucune explication rédigée dans la fiche.
2. Relayer en lecture, sans LLM chez nous : `GET /api/v1/trends/{id}/insight`, `use_llm` et `focus` transmis, `generated_by` affiché.
3. Relayer en forçant `use_llm=false` : texte modèle immédiat, jamais de LLM.

## Décision

Option 2, avec ces règles :

- Port `AiAssistant` dans `services/ports.py` (insight, puis `/ask` et `/ai/health` avec l'[ADR 0016](0016-previsions-cache-ia-data.md)) ; client [`clients/data_forecasts.py`](../../api/app/clients/data_forecasts.py), format dans [`schemas/ai.py`](../../api/app/schemas/ai.py) (contrat v2, [0017](0017-refacto-api-data-ia-v2.md)).
- Notre route garde son chemin `GET /api/v1/trends/{id}/insight`, avec l'`id` entier ; elle appelle `GET /api/v2/flavors/{id}/insight` chez Data/IA (sans `refresh` depuis la v2).
- Délai propre à l'IA (`DATA_AI_LLM_TIMEOUT_SECONDS`, 180 s), jamais le `DATA_AI_TIMEOUT_SECONDS` des tendances.
- En repli CSV ou Data/IA coupée : `503`, aucun texte généré chez nous.
- Le front affiche toujours `generated_by` (« rédigé par une IA » / « texte modèle ») et `data_limitations`.

## Conséquences

- Positives : fiche plus lisible pour les équipes métier ; aucun LLM à installer chez nous.
- Négatives, à accepter : texte non déterministe ; première réponse lente ; dépend du service `data` de Compose ([0015](0015-api-data-image-ghcr.md)) et de son Ollama ([0016](0016-previsions-cache-ia-data.md)).
- À revoir si : Data/IA retire Ollama ou change le format de `Insight`.
