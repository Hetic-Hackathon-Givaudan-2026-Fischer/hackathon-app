# 0019. Déployer sur Google Cloud Run : un service app (API + front), un service Data/IA

- Statut : acceptée (complétée par [0020](0020-cloud-sql-opentofu.md) : base sur Cloud SQL au lieu de Supabase ; par [0021](0021-ollama-sidecar-cloud-run.md) : Ollama en sidecar de `data`)
- Date : 2026-12-01
- Décideurs : Arnaud Fischer

## Contexte

L'hébergement passe de Vercel ([0013](0013-deploiement-vercel.md), que cet ADR remplace) à GCP, via Cloud Run, pour rester simple. Ce qui tourne dans [`compose.yml`](../../compose.yml), et ce que Cloud Run en permet :

| Élément  | Aujourd'hui                                                        | Sur Cloud Run                                                                                                                                                        |
| -------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api`    | cible `prod` d'[`api/Dockerfile`](../../api/Dockerfile), port 3000 | Prête : un conteneur HTTP sans état.                                                                                                                                 |
| `web`    | Vite, appels relatifs `/api/v1/...` (même origine)                 | Pas de service « statique » sur Cloud Run, pas de routage par chemin entre services.                                                                                 |
| `data`   | image GHCR `matcha-data:2.1.0`, port 8000                          | ~~Cloud Run ne tire que d'Artifact Registry ou Docker Hub, pas de GHCR.~~ Faux pour une image publique : tirée directement ([ADR 0020](0020-cloud-sql-opentofu.md)). |
| `ollama` | conteneur CPU, modèle `qwen2.5:1.5b` (~1 Go) en volume             | Pas de volume persistant : modèle retéléchargé à chaque démarrage à froid.                                                                                           |
| `db`     | `postgres:17` local, schéma `db/init/*.sql`                        | Cloud Run n'héberge pas de base.                                                                                                                                     |

Autres faits : chaque instance de l'API ouvre jusqu'à 15 connexions PostgreSQL (pool SQLAlchemy par défaut, 5 + 10) ; asyncpg met en cache ses requêtes préparées ; le délai de requête de Cloud Run (300 s par défaut) dépasse `DATA_AI_LLM_TIMEOUT_SECONDS` (180 s) ; Data/IA répond sans Ollama, avec des textes calculés ([0016](0016-previsions-cache-ia-data.md)).

## Options

1. Front servi par FastAPI (build Vite copié dans l'image `prod`, `StaticFiles` sur `/`) : un seul service, une URL, même origine, aucun code front changé. Inconvénient : une étape Node dans le Dockerfile et quelques lignes dans `main.py`.
2. Front sur Firebase Hosting, `/api/**` réécrit vers Cloud Run : aucun code changé. Inconvénient : un second produit, un second déploiement.
3. Deux services Cloud Run et un load balancer HTTPS pour router `/api` : même origine. Inconvénients : ~18 $/mois, beaucoup de configuration.

## Décision

Nous choisissons l'option 1 parce qu'elle garde tout dans Cloud Run, avec un seul domaine et le moins de configuration. Deux services, région `europe-west1` :

| Service | Image                                              | Port | Public                     | Rôle                                      |
| ------- | -------------------------------------------------- | ---- | -------------------------- | ----------------------------------------- |
| `app`   | `api/Dockerfile`, cible `prod` (+ build du front)  | 3000 | oui                        | Front sur `/`, API sur `/api/*`.          |
| `data`  | `matcha-data:2.1.0`, copiée dans Artifact Registry | 8000 | oui, protégé par `API_KEY` | API Data/IA, appelée par `app` seulement. |

Règles :

- Code : `api/Dockerfile` construit le front (`npm ci && npm run build -w web`) et copie `web/dist` dans la cible `prod` ; `app/main.py` monte `web/dist` sur `/` avec `StaticFiles(html=True)`, **après** le routeur `/api` (pas de routage côté client, donc pas de repli SPA).
- Images : poussées dans un dépôt Artifact Registry `hackathon` ; `app` est reconstruite et redéployée à chaque push sur `main` par un trigger Cloud Build (déploiement continu, configuré dans la console Cloud Run) ; l'image Data/IA y est recopiée depuis GHCR (`docker pull`, `tag`, `push`) à chaque montée de version.
- Ports : 3000 et 8000 conservés, déclarés avec `gcloud run deploy --port` ; aucun code ne lit `$PORT`.
- Base : ~~PostgreSQL externe (Supabase, déjà utilisé par Data/IA, offre gratuite) plutôt que Cloud SQL (payant dès le premier jour). Pooler de **session** (port 5432), jamais celui de transaction (6543).~~ Modifié par l'[ADR 0020](0020-cloud-sql-opentofu.md) : Cloud SQL PostgreSQL 17, payé par le crédit de l'essai GCP. `db/init/*.sql` joué à la main une fois.
- Secrets dans Secret Manager, injectés avec `--set-secrets` : `DATABASE_URL` et `DATA_AI_KEY` côté `app`, la même clé en `API_KEY` côté `data`. Le compte de service de Cloud Run reçoit `roles/secretmanager.secretAccessor`. Jamais de secret dans le dépôt, une image ou une ligne de commande.
- `DATA_AI_URL` de `app` = URL du service `data`, en `--set-env-vars`.
- ~~`--max-instances=3` sur `app` (3 × 15 = 45 connexions, sous les 60 de Supabase gratuit)~~ 1 instance au plus sur `app` (25 connexions sur Cloud SQL `db-f1-micro`, [ADR 0020](0020-cloud-sql-opentofu.md)), `2` sur `data`.
- ~~Ollama non déployé : `data` répond avec ses textes calculés.~~ Ollama en sidecar de `data`, modèle dans l'image ([ADR 0021](0021-ollama-sidecar-cloud-run.md)).

## Conséquences

- Positives : une URL, même origine, pas de CORS ; code de l'API et du front inchangé (hors montage du build) ; déploiement automatique à chaque push sur `main` ; tout en conteneurs, comme en dev ; gratuit au repos (`--min-instances=0`).
- Négatives, à accepter : démarrage à froid de quelques secondes (`--min-instances=1` sur `app` le jour d'une démo, puis 0) ; copie manuelle de l'image Data/IA ; pas de textes rédigés par le LLM en production ; textes IA mis en cache par `data` perdus à l'arrêt d'une instance (disque en mémoire) ; dashboard et Swagger publics (comme sur Vercel) ; ~~base hors GCP~~ base payante après l'essai GCP (~10 €/mois, [ADR 0020](0020-cloud-sql-opentofu.md)).
- À revoir si : textes LLM exigés en production (service `ollama` avec modèle dans l'image, ou GPU L4) ; dashboard à protéger (`--no-allow-unauthenticated` + IAP) ; `data` à rendre privé (`--ingress=internal` + egress VPC de `app`).
