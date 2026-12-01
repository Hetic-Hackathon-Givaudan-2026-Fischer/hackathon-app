# 0015. Lancer l'API Data/IA dans Compose, depuis son image GHCR

- Statut : acceptée (complétée par [0016](0016-previsions-cache-ia-data.md) et [0017](0017-refacto-api-data-ia-v2.md))
- Date : 2026-11-13
- Décideurs : Arnaud Fischer

## Contexte

L'API Data/IA (FlavorTrends, dépôt [Matcha-Data](https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/Matcha-Data)) était exposée par un tunnel ngrok ([ADR 0008](0008-source-tendances-repli.md)) : URL qui change à chaque relance, tunnel qui tombe, données réelles seulement quand l'équipe Data/IA est en ligne. On veut toute la stack, Data/IA comprise, en un seul `docker compose up --build`.

## Options

1. Garder ngrok : rien à faire, mais dépend d'un poste de l'équipe Data/IA.
2. Construire l'image depuis le dépôt git (`build: <url git>`) : pas de registre, mais chaque poste reconstruit l'image (scikit-learn, pandas) et `--build` la reconstruit à chaque lancement.
3. Chemin relatif `../Matcha-Data` ou `include:` : impose de cloner les deux dépôts côte à côte.
4. Image publiée sur GHCR par la CI de Matcha-Data, tirée par Compose : rien à cloner ni à construire côté app ; l'image testée en CI est celle qui tourne.

## Décision

Option 4.

- Matcha-Data publie `ghcr.io/hetic-hackathon-givaudan-2026-fischer/matcha-data` (amd64 et arm64) à chaque push sur `main` (`:latest`, `:sha-<commit>`) et à chaque tag `v*`.
- Le service `data` de [`compose.yml`](../../compose.yml) tire un tag de version figé (`2.0.0` depuis l'[ADR 0017](0017-refacto-api-data-ia-v2.md), `2.1.0` depuis le 2026-12-01, au lieu de `:latest`), avec `pull_policy: missing`, port `127.0.0.1:8000`. Un push sur `main` chez Data/IA ne change donc rien chez nous.
- Monter de version : Matcha-Data pousse un tag git `vX.Y.Z` (la CI publie `:X.Y.Z`), puis on change le tag dans `compose.yml`. Retour en arrière : le tag précédent.
- `api` attend que `data` soit sain ; `DATA_AI_URL=http://data:8000` par défaut (`api/.env.example`).
- Le repli CSV de l'ADR 0008 reste en place si `data` tombe ou si `DATA_AI_URL` pointe ailleurs.

## Conséquences

- Positives : stack complète en une commande, sans dépendre d'un tunnel ; mêmes données pour toute l'équipe ; retour en arrière possible par un tag `sha-…`.
- Négatives, à accepter : les données servies sont celles de `data/sample` au moment du build de l'image ; une image déjà présente en local n'est pas re-téléchargée (`docker compose pull data` pour forcer) ; un tag oublié chez Data/IA (`vX.Y.Z`) bloque le premier `docker compose up`. Ollama tourne dans Compose ([0016](0016-previsions-cache-ia-data.md)), rien à installer sur la machine hôte.
- À revoir si : le package GHCR devient privé (`docker login ghcr.io` pour chaque poste) ; l'API Data/IA a besoin d'une base ou de secrets à l'exécution.
