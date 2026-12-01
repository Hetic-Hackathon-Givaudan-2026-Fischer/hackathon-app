# Réponses réelles de l'API Data/IA « FlavorTrends »

Enregistrées le 2026-12-01 sur la v2.0.0 de l'API
([Swagger](../../../../docs/data/swagger-data/openapi.json), [ADR 0017](../../../../docs/adr/0017-refacto-api-data-ia-v2.md)) :
elles servent de contrat aux tests de [`app/clients/data_trends.py`](../../../app/clients/data_trends.py)
et [`data_forecasts.py`](../../../app/clients/data_forecasts.py). Identifiants : curry = 72, ube = 13.

| Fichier              | Route Data/IA                                  | Retouche                        |
| -------------------- | ---------------------------------------------- | ------------------------------- |
| `health.json`        | `GET /api/v2/health`                           | aucune                          |
| `trends.json`        | `GET /api/v2/flavors`                          | 5 arômes sur 102, un par statut |
| `trend_curry.json`   | `GET /api/v2/flavors/72`                       | aucune                          |
| `model_metrics.json` | `GET /api/v2/model-metrics`                    | aucune                          |
| `ai_indicators.json` | `GET /api/v2/ai/indicators`                    | les 5 arômes de `trends.json`   |
| `simulate.json`      | `POST /api/v2/simulate` (corps `{}`)           | aucune                          |
| `forecast_ube.json`  | `GET /api/v2/flavors/13/forecast`              | aucune                          |
| `insight_ube.json`   | `GET /api/v2/flavors/13/insight?use_llm=false` | aucune                          |
| `ask.json`           | `POST /api/v2/ask` (`use_llm: false`)          | aucune                          |
| `ai_health.json`     | `GET /api/v2/ai/health` (Ollama coupé)         | aucune                          |

Si l'équipe Data/IA change son format : réenregistrer ces fichiers, puis adapter
`data_trends.py` (tendances) ou `app/schemas/forecast.py` / `ai.py` (prévisions, IA)
jusqu'à ce que les tests passent. `forecast_ube.json` sert aussi de référence au
cache CSV (`test_forecast_cache.py`).
