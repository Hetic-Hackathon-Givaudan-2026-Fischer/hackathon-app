# hackathon-app

Application du hackathon Givaudan : les **tendances d'arômes** de l'équipe Data/IA, présentées dans un showroom 3D interne.

- **En dev** : tout tourne dans Docker (front, API, base). Rien d'autre à installer que Docker et Git.
- **En démo** : front, API et Data/IA sont déployés sur Google Cloud Run, base sur Cloud SQL, derrière un seul domaine.

## Démarrage rapide

Depuis un terminal **de ta machine** (pas du dev container) :

```bash
git clone https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/hackathon-app.git
cd hackathon-app
```

Puis, au choix :

| Option                      | Commande                    | Pour qui                                                                   |
| --------------------------- | --------------------------- | -------------------------------------------------------------------------- |
| **A. Script** (recommandée) | `./setup.sh`                | Premier lancement : vérifie Docker, les ports et `api/.env`, puis démarre. |
| **B. Docker Compose seul**  | `docker compose up --build` | Tu connais Docker : démarre tout, logs dans le terminal, `Ctrl+C` arrête.  |

Puis ouvre http://localhost:5173. Le premier lancement prend quelques minutes (images Docker, dépendances).

L'API Data/IA (service `data`, image GHCR du dépôt [Matcha-Data](https://github.com/Hetic-Hackathon-Givaudan-2026-Fischer/Matcha-Data)) démarre avec le reste. Sans `DATA_AI_URL` dans `api/.env`, l'app tourne quand même, avec des données de repli (voir [section 6](#6-données-dataia-et-csv-de-repli)).

**Sommaire**

1. [Ce que fait l'application](#1-ce-que-fait-lapplication)
2. [Installation](#2-installation)
3. [Hôte ou dev container : où lancer quoi](#3-hôte-ou-dev-container--où-lancer-quoi)
4. [Coder dans le dev container](#4-coder-dans-le-dev-container)
5. [Architecture](#5-architecture)
6. [Données Data/IA et CSV de repli](#6-données-dataia-et-csv-de-repli)
7. [Déploiement sur Google Cloud Run](#7-déploiement-sur-google-cloud-run)
8. [Tâches courantes](#8-tâches-courantes)
9. [Qualité du code et CI](#9-qualité-du-code-et-ci)
10. [Dépannage](#10-dépannage)
11. [Sécurité](#11-sécurité)

---

## 1. Ce que fait l'application

Une seule vue, le **showroom 3D** (`/`), pour les équipes Givaudan ([ADR 0022](docs/adr/0022-showroom-seule-vue.md)) :

- **Vue d'ensemble** : une étagère de 20 arômes, les plus prometteurs en haut à gauche (« Agir maintenant », du plus durable au moins durable, puis « Surveiller »…).
- **Un arôme au premier plan** (clic sur un produit) : courbe des 12 derniers mois et prévision jusqu'en 2027, durabilité, direction à 3 mois, preuve marché ; flèches pour passer à l'arôme suivant, clic en dehors ou Échap pour revenir à l'étagère ; fiche complète (prévision, explication IA, sources) sur demande, refermée par un clic en dehors ou Échap, avec un **rapport d'opportunité en PDF** à télécharger ([ADR 0023](docs/adr/0023-rapport-opportunite-pdf.md)).
- **Barre latérale** : filtres par pays (Monde par défaut : classement, prévisions, fiche et rapport PDF suivent), par niveau d'action et par type de produit (l'emballage suit), assistant IA.

Toutes les données passent par notre API (`/api/v1/...`), documentée dans le Swagger : http://localhost:3000/api/docs.

| Domaine               | Routes                                                                                                                                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Santé                 | `GET /health`                                                                                                                                                                                                  |
| Dashboard             | `GET /dashboard/summary`, `GET /families`, `GET /product-types`                                                                                                                                                |
| Tendances             | `GET /trends`, `GET /trends/{trend_id}`                                                                                                                                                                        |
| Rapport               | `GET /report`, `GET /report/trends/{trend_id}`, `GET /report/model`, `POST /report/issues`                                                                                                                     |
| Simulation            | `POST /simulate`                                                                                                                                                                                               |
| Prévisions            | `GET /trends/{trend_id}/forecast`, `/trends/{trend_id}/scenarios`, `/trends/{trend_id}/countries`, `/forecasts`, `/priorities`, `/regions/{region}/priorities`, `/signals`, `/diffusion/radar`, `/reliability` |
| Rapport d'opportunité | `GET /trends/{trend_id}/opportunity-report` : PDF à télécharger (verdict, preuves, courbe, analyse IA, débouchés)                                                                                              |
| IA                    | `GET /ai/health`, `GET /trends/{trend_id}/insight`, `POST /ask`                                                                                                                                                |

---

## 2. Installation

### Prérequis

| Outil                                                           | Obligatoire ?                         | Vérifier avec            |
| --------------------------------------------------------------- | ------------------------------------- | ------------------------ |
| [Docker](https://docs.docker.com/get-docker/) + Compose v2      | Oui                                   | `docker compose version` |
| Git                                                             | Oui                                   | `git --version`          |
| VS Code (extension _Dev Containers_) ou [Zed](https://zed.dev/) | Non, seulement pour coder dans Docker |                          |

**Ni Node ni Python** ne sont nécessaires sur ta machine : tout tourne dans les conteneurs.

Deux façons de démarrer, au choix. Les deux construisent les images et créent `api/.env` à partir de `api/.env.example` s'il manque.

### Option A (recommandée) : `setup.sh`

```bash
./setup.sh
```

Le script est **relançable sans risque** : ce qui est déjà fait est sauté. Sous Windows, lance-le depuis **Git Bash** ou **WSL**.

| Étape         | Ce que fait le script                                                               |
| ------------- | ----------------------------------------------------------------------------------- |
| Hôte          | Refuse de tourner dans un conteneur : il faut le lancer depuis ta machine.          |
| Docker        | Vérifie que Docker est installé, que le démon répond et que Compose v2 est présent. |
| Configuration | Crée `api/.env` à partir de `api/.env.example` s'il n'existe pas.                   |
| Données       | Indique si `DATA_AI_URL` est renseignée (sinon : CSV de repli, sans modèle).        |
| Ports         | Vérifie que 3000, 5173 et 5433 sont libres (sauf si la stack tourne déjà).          |
| Démarrage     | `docker compose up -d --build --wait api web`, puis attend que tout soit sain.      |

La stack tourne en arrière-plan ; le terminal est rendu une fois tout sain.

### Option B : `docker compose up --build`

```bash
docker compose up --build
```

Aucune vérification préalable : Compose construit les images, crée `api/.env` (service `install`) et démarre **tous** les services, y compris `dev` (le poste de travail du dev container). Les logs défilent dans le terminal ; `Ctrl+C` arrête tout.

| Variante                              | Commande                                      |
| ------------------------------------- | --------------------------------------------- |
| En arrière-plan                       | `docker compose up -d --build`                |
| Sans `dev`, comme `setup.sh`          | `docker compose up -d --build --wait api web` |
| Vérifier : api, web et db « healthy » | `docker compose ps`                           |

### Ce qui tourne une fois lancé

| Adresse                             | Quoi                                              |
| ----------------------------------- | ------------------------------------------------- |
| http://localhost:5173               | Le front                                          |
| http://localhost:3000/api/docs      | Swagger : toutes les routes, testables en un clic |
| http://localhost:3000/api/v1/health | Santé de l'API, de la base et de l'API Data/IA    |
| http://localhost:5173/api/...       | La même API, à travers le proxy du front          |
| `localhost:5433` (user / mdp `app`) | PostgreSQL, pour TablePlus, DBeaver, `psql`…      |

---

## 3. Hôte ou dev container : où lancer quoi

Le projet a **deux terminaux**, qui ne servent pas à la même chose :

| Terminal                                       | Sert à                  | Commandes                                                  |
| ---------------------------------------------- | ----------------------- | ---------------------------------------------------------- |
| **Ta machine** (l'hôte)                        | Piloter Docker          | `./setup.sh`, `docker compose …`, `tofu …`, `gcloud …`     |
| **Dev container** (invite `node@…:/workspace`) | Coder, tester, commiter | `npm run …`, `uv run …` (dans `api/`), `git`, `gh`, `psql` |

Le dev container n'a **pas** accès à Docker, volontairement : ce serait un accès root à ta machine. Pour savoir où tu es :

```bash
whoami   # « node » dans le dev container
pwd      # « /workspace » dans le dev container
```

---

## 4. Coder dans le dev container

Optionnel, mais recommandé : l'éditeur s'attache au conteneur `dev`, avec Node 24, Python 3.13, uv, git, `psql`, ESLint, Prettier et ruff déjà configurés. Il démarre la stack tout seul si besoin.

À la création, le conteneur installe les dépendances Python dans `api/.venv` (`uv sync`) et active le hook pre-commit. `pyrightconfig.json` indique ce venv à l'éditeur (Pylance, basedpyright) : sans lui, les imports de FastAPI apparaissent en erreur.

<details>
<summary><b>VS Code</b></summary>

<br>

1. Ouvre le dossier `hackathon-app`.
2. Palette (`Ctrl+Shift+P`) → _Dev Containers: Reopen in Container_.

</details>

<details>
<summary><b>Zed</b></summary>

<br>

1. Ouvre **le dossier `hackathon-app` lui-même**, pas son parent : Zed ne cherche `.devcontainer/` qu'à la racine du projet ouvert.
   ```bash
   zed chemin/vers/hackathon-app
   ```
2. Clique sur la notification _Open in Container_, ou palette (`Ctrl+Shift+P`) → _Open Dev Container_.

C'est bon quand **Hackathon** s'affiche en haut à gauche et que la racine du projet s'appelle **workspace**.

Après une modification de `.devcontainer/`, Zed ne reconstruit pas tout seul : `docker compose down` depuis ta machine, puis rouvre dans le conteneur.

</details>

<details>
<summary><b>Sans éditeur, dans un terminal</b></summary>

<br>

```bash
docker compose up -d dev
docker compose exec dev bash
```

</details>

<details>
<summary><b>Avec un agent IA (Claude Code, Codex…)</b></summary>

<br>

`AGENTS.md` donne aux agents les règles du dépôt (Claude Code le lit via `CLAUDE.md`). Pour le code FastAPI, il les renvoie au **skill officiel de FastAPI**, dans `.agents/skills/fastapi/` (`SKILL.md` pour les conventions, `references/` pour le détail).

| Agent       | Comment l'utiliser                                                                     |
| ----------- | -------------------------------------------------------------------------------------- |
| Codex       | Il découvre seul `.agents/skills/` ; pour le forcer, écris `$fastapi` dans ta demande. |
| Claude Code | Précise-le dans ta demande : « en suivant `.agents/skills/fastapi` ».                  |
| Humain      | Le skill se lit comme une doc : commence par la _Quick Reference_ de `SKILL.md`.       |

**Les ADR l'emportent sur le skill.** Là où le skill contredit un ADR « acceptée », l'ADR gagne :

| Le skill conseille                      | Ce dépôt fait                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------ |
| SQLModel                                | SQLAlchemy async + asyncpg ([ADR 0004](docs/adr/0004-backend-fastapi.md)).     |
| Lancer l'API avec `fastapi dev`         | `uvicorn --reload`, lancé par `docker compose` (`api/Dockerfile`).             |
| Ajouter une bibliothèque (Asyncer, ty…) | Lire d'abord `docs/adr/` ; un changement de composant passe par un nouvel ADR. |

</details>

---

## 5. Architecture

```
 navigateur ──► web (Vite, :5173) ──/api──► api (FastAPI, :3000) ──► db (PostgreSQL, :5433)
                                                 │
                                                 ├──► data (API Data/IA, :8000)        si DATA_AI_URL est renseignée (défaut)
                                                 └──► CSV de repli                     si DATA_AI_URL est vide, ou Data/IA coupée
```

### Le dépôt

| Dossier / fichier         | Contenu                                                                            |
| ------------------------- | ---------------------------------------------------------------------------------- |
| `web/`                    | Front React + TypeScript + Tailwind (Vite), scène 3D three.js.                     |
| `api/`                    | API FastAPI + Python 3.13 (uv).                                                    |
| `db/init/`                | Schéma de la base, joué **au premier démarrage seulement**.                        |
| `openapi.yaml`            | Contrat de notre API, généré depuis FastAPI ; les types du front en sont générés.  |
| `docs/data/swagger-data/` | Contrat de l'API Data/IA (`openapi.json`, v2.1.0).                                 |
| `docs/adr/`               | Les décisions d'architecture (ADR) : **à lire avant de changer un composant**.     |
| `infra/`                  | Infrastructure GCP en OpenTofu ([section 7](#7-déploiement-sur-google-cloud-run)). |
| `vercel.json`             | Ancien déploiement Vercel (ADR 0013, remplacé) : à supprimer.                      |
| `.devcontainer/`          | Le conteneur `dev`.                                                                |
| `.github/workflows/`      | La CI ([section 9](#9-qualité-du-code-et-ci)).                                     |
| `AGENTS.md`, `.agents/`   | Consignes et skills des agents IA.                                                 |

### L'API (`api/app/`)

```
api/app/
├── main.py              # crée l'app : connexions, routeur, gestion des erreurs
├── core/config.py       # configuration, lue dans api/.env
├── db/                  # connexion à PostgreSQL
├── models/              # les tables (SQLAlchemy)
├── schemas/             # les entrées et sorties de l'API (Pydantic)
├── repositories/        # les requêtes SQL
├── clients/             # API Data/IA, CSV de repli, bascule entre les deux
├── services/            # la logique métier ; ports.py = les interfaces (Protocol)
├── renderers/           # mise en page (rapport PDF, fpdf2) ; assets/fonts/ = sa police
└── api/
    ├── deps.py          # l'injection : le SEUL endroit qui choisit les implémentations
    └── v1/
        ├── router.py    # regroupe les endpoints de la v1
        └── endpoints/   # health, dashboard, trends, report, simulation, forecasts, ai, opportunity
```

Règles ([ADR 0004](docs/adr/0004-backend-fastapi.md)) :

- **Endpoint mince** : il reçoit un schéma, appelle un service, renvoie un schéma. Jamais de SQL ni de logique métier dedans.
- **Logique métier** dans `services/`, **requêtes SQL** dans `repositories/`.
- **Tout accès externe** (base, Data/IA) passe par `api/deps.py` : en test, on le remplace sans toucher au code.
- **Nouvelle version d'API** : à côté (`api/v2/`), sans casser la v1.

### Le front (`web/src/`)

| Dossier       | Contenu                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| `atelier/`    | Le showroom : gondole three.js, arôme au premier plan, cartes, barre latérale, DA sombre (`glass.ts`). |
| `components/` | Fiche d'un arôme, assistant IA, états communs ; jamais d'import de `three`.                            |
| `engine/`     | Ancien moteur du magasin 3D ; le showroom en réutilise les outils partagés.                            |
| `hooks/`      | Les appels à l'API, l'assistant, les raccourcis clavier.                                               |
| `api/`        | Seul accès réseau : client `openapi-fetch`, types générés depuis `openapi.yaml`.                       |
| `immersive/`  | Lien entre un rayon et les familles d'arômes (emballage par défaut).                                   |
| `lib/`        | Mise en forme partagée (nombres, dates, familles, origine des données).                                |

Le pourquoi : [ADR 0007](docs/adr/0007-front-react.md) (React + three.js) et [ADR 0012](docs/adr/0012-types-front-openapi.md) (types générés).

### Les tests (`api/tests/`)

| Niveau         | Teste               | Avec                                                          |
| -------------- | ------------------- | ------------------------------------------------------------- |
| `unit/`        | Services et clients | Des faux (`tests/fakes.py`)                                   |
| `api/`         | Les routes          | Dépendances remplacées (`app.dependency_overrides`)           |
| `integration/` | Les repositories    | Un vrai PostgreSQL ; sautés si `TEST_DATABASE_URL` est absent |

L'API Data/IA n'est jamais appelée en test : ses réponses sont enregistrées dans `tests/fixtures/data_ai/`.

---

## 6. Données Data/IA et CSV de repli

L'API lit les tendances d'arômes chez l'équipe Data/IA. Quand elle ne répond pas, elle **bascule automatiquement** sur un CSV ([ADR 0008](docs/adr/0008-source-tendances-repli.md)).

| `DATA_AI_URL` dans `api/.env` | Données servies                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| Renseignée                    | API Data/IA (statuts, scores, séries). Si elle est coupée (timeout, `5xx`…) : CSV. |
| Vide                          | CSV de repli (`api/app/data/`) : indicateurs bruts, sans modèle.                   |

**Comment savoir d'où viennent les données ?**

- Chaque réponse porte `origin` (`data_ai` ou `csv_fallback`) et `data_date`.
- Un arôme a un `id` **entier** stable, le même chez Data/IA et dans nos CSV (`/api/v1/trends/72`). Le `slug` (`curry`) n'est qu'un champ ([ADR 0017](docs/adr/0017-refacto-api-data-ia-v2.md)).
- `GET /api/v1/health` donne l'état de Data/IA : `up`, `down` ou `non_configuree`.

**Ce qui manque en repli CSV** (le reste se calcule chez nous à l'identique : filtres, tri, pagination, KPI) :

| Donnée / route                | Avec Data/IA                     | En repli CSV              |
| ----------------------------- | -------------------------------- | ------------------------- |
| `status`, `score`, `analysis` | Renseignés                       | `null`                    |
| `product_types` d'un arôme    | Renseignés                       | Vide                      |
| `GET /api/v1/report/model`    | Métriques du modèle              | `200`, `available: false` |
| `POST /api/v1/simulate`       | Probabilité d'une hausse durable | `503`                     |

**Prévisions et IA** ([ADR 0016](docs/adr/0016-previsions-cache-ia-data.md)) : les routes Prévisions de Data/IA (`/trends/{id}/forecast`, `/forecasts`, `/priorities`, `/signals`…) sont relayées au contrat Data/IA v2 (clés anglaises, `flavor_id` entier), dans `data`. Data/IA coupée ou non configurée : elles sont servies par le cache pré-calculé (`api/app/data/cache/`), avec `origin: "cache"`. L'IA générative (`/ai/health`, `/trends/{id}/insight`, `POST /ask`) n'a pas de cache : `503` sans Data/IA. `POST /ask` ajoute `blocks` à la réponse de Data/IA : le texte découpé en sections (titre de l'arôme, puces, palmarès) par `services/assistant.py`, pour l'affichage.

### Le service `data` (image GHCR)

Par défaut, `DATA_AI_URL=http://data:8000` : l'API Data/IA tourne dans Compose ([ADR 0015](docs/adr/0015-api-data-image-ghcr.md)). Son image est publiée par le dépôt Matcha-Data ; `compose.yml` fige le tag `2.1.0` (contrat v2, [ADR 0017](docs/adr/0017-refacto-api-data-ia-v2.md) ; 2.1.0 est rétrocompatible avec 2.0.0) : un push sur leur `main` ne change rien chez nous. Changer de version = changer ce tag.

| Besoin                                   | Commande / réglage                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------- |
| Swagger de l'API Data/IA                 | http://localhost:8000/docs                                                 |
| Lancer sans réseau (image déjà en cache) | `docker compose up --pull never`                                           |
| Utiliser une autre API Data/IA (ngrok…)  | Son URL dans `DATA_AI_URL` (`api/.env`), puis `docker compose restart api` |
| Textes IA (Ollama)                       | Service `ollama` de Compose ; modèle (~1 Go) téléchargé au 1er lancement   |

Si ton `api/.env` date d'avant ce service, mets-y `DATA_AI_URL=http://data:8000` puis `docker compose restart api`.

Si l'équipe Data/IA protège son API, mets sa clé dans `DATA_AI_KEY` (envoyée dans l'en-tête `X-API-Key`). Cette clé se transmet **hors de git**.

### Toutes les variables de `api/.env`

| Variable                      | Rôle                                                | Défaut             |
| ----------------------------- | --------------------------------------------------- | ------------------ |
| `DATABASE_URL`                | Connexion PostgreSQL (`postgres://…` suffit).       | La base de Compose |
| `DATA_AI_URL`                 | URL de l'API Data/IA ; vide = CSV seul.             | `http://data:8000` |
| `DATA_AI_KEY`                 | Clé de l'API Data/IA, si elle en demande une.       | Vide               |
| `DATA_AI_LLM_TIMEOUT_SECONDS` | Délai des textes IA (insight, ask).                 | `180`              |
| `DATA_AI_TIMEOUT_SECONDS`     | Délai au-delà duquel Data/IA est jugée injoignable. | `5`                |

---

## 7. Déploiement sur Google Cloud Run

Deux services Cloud Run et une base Cloud SQL, décrits en OpenTofu dans [`infra/`](infra/) ([ADR 0019](docs/adr/0019-deploiement-cloud-run.md), [ADR 0020](docs/adr/0020-cloud-sql-opentofu.md), [ADR 0021](docs/adr/0021-ollama-sidecar-cloud-run.md)) :

```
navigateur ──► Cloud Run « app » (:3000) ──► Cloud SQL PostgreSQL 17 (socket /cloudsql)
                ├── /      front (web/dist, app.frontend)
                └── /api   FastAPI ──X-API-Key──► Cloud Run « data » (:8000, image copiée de GHCR)
                                                     └── sidecar « ollama » (127.0.0.1:11434, modèle dans l'image)
```

| Service | Image                                                   | Contenu                                                     |
| ------- | ------------------------------------------------------- | ----------------------------------------------------------- |
| `app`   | cible `prod` d'`api/Dockerfile`, dans Artifact Registry | Le front (build Vite) sur `/`, l'API sur `/api/*`, une URL. |
| `data`  | `matcha-data` (copiée de GHCR) + `ollama`, registry     | L'API Data/IA, avec Ollama en sidecar : textes du LLM.      |

Le front appelle l'API sur le même domaine (`/api/v1/...`) : pas de CORS. Le proxy de `vite.config.ts` ne sert qu'en dev. Les secrets (`DATABASE_URL`, clé Data/IA) sont générés par OpenTofu et rangés dans Secret Manager : personne ne les saisit.

> ⚠️ Le showroom interne et le Swagger sont **publics**. N'y mets pas de données sensibles tant qu'aucune protection (IAP, auth applicative) n'est en place.

Tout se lance depuis **ta machine** (pas le dev container) : il faut [`gcloud`](https://cloud.google.com/sdk/docs/install), [OpenTofu](https://opentofu.org/docs/intro/install/) (`tofu`) et Docker.

### Mise en place (une seule fois)

**1. Projet GCP et identifiants**

```bash
gcloud auth login
gcloud auth application-default login     # identifiants lus par OpenTofu
gcloud projects create <PROJET>           # ou un projet existant
gcloud config set project <PROJET>
```

Puis, dans la console GCP → Facturation : lier un compte de facturation au projet (l'essai gratuit suffit).

**2. Bucket de l'état OpenTofu**, seule ressource créée à la main. L'état contient les mots de passe : les lecteurs du projet n'y ont pas accès.

```bash
gcloud storage buckets create gs://<PROJET>-tfstate --location=europe-west1 \
  --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets update gs://<PROJET>-tfstate --versioning
for role in legacyBucketReader legacyObjectReader; do
  gcloud storage buckets remove-iam-policy-binding gs://<PROJET>-tfstate \
    --member=projectViewer:<PROJET> --role=roles/storage.$role
done
gcloud storage buckets get-iam-policy gs://<PROJET>-tfstate   # plus aucun projectViewer
```

**3. Variables**

```bash
cd infra
cp terraform.tfvars.example terraform.tfvars   # project_id, e-mails de l'équipe (ignoré par git)
tofu init -backend-config="bucket=<PROJET>-tfstate"
```

**4. Premier déploiement, en deux temps** : Cloud Run refuse de créer `app` tant que son image n'existe pas.

```bash
# app_image_tag : obligatoire, mais inutilisé tant que app n'existe pas
tofu apply -target=google_artifact_registry_repository.hackathon -var app_image_tag=init
gcloud auth configure-docker europe-west1-docker.pkg.dev
```

Puis la première image, construite depuis ta machine sur `main` à jour (Cloud SQL : 5 à 10 min la première fois) :

```bash
REGISTRY=$(tofu -chdir=infra output -raw registry)
TAG=$(git rev-parse --short HEAD)
docker build --platform linux/amd64 -f api/Dockerfile --target prod -t $REGISTRY/app:$TAG .
docker push $REGISTRY/app:$TAG
docker build --platform linux/amd64 -t $REGISTRY/ollama:0.5.7-qwen2.5-1.5b infra/ollama   # modèle inclus (~1 Go)
docker push $REGISTRY/ollama:0.5.7-qwen2.5-1.5b
# Cloud Run refuse de mélanger ghcr.io et Artifact Registry dans un service : copie de l'image Data/IA
docker pull --platform linux/amd64 ghcr.io/hetic-hackathon-givaudan-2026-fischer/matcha-data:2.1.0
docker tag ghcr.io/hetic-hackathon-givaudan-2026-fischer/matcha-data:2.1.0 $REGISTRY/matcha-data:2.1.0
docker push $REGISTRY/matcha-data:2.1.0
tofu -chdir=infra apply -var app_image_tag=$TAG
```

**5. Schéma de la base.** Console GCP → SQL → `hackathon-db` → **Cloud SQL Studio**, base `app`, utilisateur `app`. Mot de passe : `gcloud secrets versions access latest --secret=database-url` (entre `app:` et `@`). Y coller et lancer chaque fichier de `db/init/*.sql`. En ligne de commande, avec `psql` : `gcloud sql connect hackathon-db --user=app --database=app`, puis `\i db/init/<fichier>.sql`.

**6. Déploiement continu.** Console GCP → Cloud Run → `app` → **Configurer le déploiement continu** : GitHub, ce dépôt, branche `^main$`, type de build Dockerfile, emplacement `/api/Dockerfile`. Le trigger Cloud Build est créé par la console, hors OpenTofu.

### Déployer une nouvelle version

Merger dans `main` et pousser : le trigger construit l'image (dernière étape du Dockerfile, `prod`) et déploie une nouvelle révision de `app`. Suivi : Console GCP → Cloud Build → Historique. `tofu apply` ne touche plus à l'image de `app` (`ignore_changes` dans `infra/run.tf`).

Vérifier :

```bash
curl "$(tofu -chdir=infra output -raw app_url)/api/v1/health"    # base et Data/IA joignables
```

L'URL `app_url` ouvre le showroom ; les réponses portent `origin: data_ai`.

### Autres opérations

| Besoin                       | Commande                                                                                                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jour de démo (pas d'attente) | `tofu -chdir=infra apply -var app_min_instances=1`, puis le même avec `=0`                                                                                      |
| Nouvelle version de Data/IA  | Copier l'image dans le registry (`pull`, `tag`, `push`, étape 4), changer `data_image_tag` dans `infra/variables.tf` (même tag que `compose.yml`), puis `apply` |
| Changer de modèle / d'Ollama | `infra/ollama/Dockerfile`, nouveau tag dans `ollama_image` (`infra/run.tf`), build + push, puis `apply`                                                         |
| Ajouter un membre en lecture | Son e-mail dans `viewers` de `infra/terraform.tfvars`, puis `apply`                                                                                             |
| Nouveau fichier `db/init/`   | Le jouer à la main dans Cloud SQL Studio (étape 5)                                                                                                              |
| Journaux                     | Console GCP → Cloud Run → `app` ou `data` → Journaux                                                                                                            |

`app` est limitée à **une instance** : la base `db-f1-micro` accepte 25 connexions, chaque instance en ouvre jusqu'à 15. Pour plus, passer `db_tier` à `db-g1-small` (50) avant de toucher à `max_instance_count`.

---

## 8. Tâches courantes

| Je veux…                                            | Commande                                                 | Où                    |
| --------------------------------------------------- | -------------------------------------------------------- | --------------------- |
| Voir l'état des services                            | `docker compose ps`                                      | Hôte                  |
| Lire les logs de l'API                              | `docker compose logs -f api` (ou `web`, `db`, `install`) | Hôte                  |
| Prendre en compte un changement de `api/.env`       | `docker compose restart api`                             | Hôte                  |
| Prendre en compte un changement de `api/Dockerfile` | `docker compose up -d --build api`                       | Hôte                  |
| Tout arrêter                                        | `docker compose down`                                    | Hôte                  |
| Ouvrir une console SQL                              | `docker compose exec db psql -U app app`                 | Hôte                  |
| Lancer les tests de l'API                           | `uv run pytest`                                          | Dev container, `api/` |

### Ajouter une dépendance Python

Dans le dev container :

```bash
cd api
uv add <paquet>          # ou uv add --dev <paquet> pour un outil de dev
```

Commite `api/pyproject.toml` **et** `api/uv.lock`. Puis, depuis ta machine : `docker compose restart api`. Au redémarrage, l'API installe ce qui manque. Les coéquipiers n'ont qu'à faire `git pull` et ce même redémarrage.

### Après un changement de schéma Pydantic

Les types du front ne s'écrivent **jamais** à la main ([ADR 0012](docs/adr/0012-types-front-openapi.md)). Dans le dev container :

```bash
cd api && uv run python -m app.scripts.export_openapi   # 1. régénère openapi.yaml
cd .. && npm run gen:api                                # 2. régénère web/src/api/schema.d.ts
```

Commite les deux fichiers : la CI échoue s'ils ne correspondent plus au code.

### Réinitialiser la base

`db/init/*.sql` n'est joué qu'au **premier** démarrage de la base. Pour tout rejouer (⚠️ efface les données), depuis ta machine :

```bash
docker compose down
rm -rf db/data
./setup.sh                  # ou : docker compose up --build
```

Les données vivent dans le dossier `db/data/`, pas dans un volume : `docker compose down -v` ne les efface **pas**.

Pour jouer un seul nouveau fichier sans rien perdre :

```bash
docker compose exec -T db psql -U app -d app -v ON_ERROR_STOP=1 < db/init/003-report-issues.sql
```

---

## 9. Qualité du code et CI

| Outil        | Rôle                                                                       |
| ------------ | -------------------------------------------------------------------------- |
| **ESLint**   | Front : erreurs probables (variable inutilisée, promesse oubliée, `any`…). |
| **Prettier** | Front et docs : la forme (guillemets, indentation, retours à la ligne).    |
| **ruff**     | API : lint et formatage du Python.                                         |
| **pytest**   | API : tests des services, des routes et des repositories.                  |
| **husky**    | À chaque commit : ESLint, Prettier et ruff sur les fichiers indexés.       |

Dans VS Code et Zed, le dev container formate à l'enregistrement.

### Avant d'ouvrir une pull request

Dans le dev container, ces commandes doivent toutes passer :

```bash
# À la racine
npm run lint           # ESLint
npm run format:check   # Prettier, sans modifier (npm run format pour corriger)

# Dans api/
uv run ruff check      # lint (--fix pour corriger)
uv run ruff format     # formatage
uv run pytest          # tests
```

### Ce que vérifie la CI

À chaque pull request, et à chaque push sur `main` ou `develop` :

| Workflow       | Vérifie                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------- |
| `ci.yml`       | Front : ESLint, Prettier, types à jour, build. API : ruff, `openapi.yaml` à jour.           |
| `tests.yml`    | `uv run pytest`.                                                                            |
| `security.yml` | Scans de sécurité, dont l'image `prod` de l'API ([ADR 0005](docs/adr/0005-ci-securite.md)). |

Une règle ESLint qui ne convient pas à l'équipe se désactive dans `eslint.config.mjs`, avec un commentaire qui la justifie.

---

## 10. Dépannage

### Installation et dev container

| Symptôme                                                     | Cause et solution                                                                                             |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `./setup.sh` → `Docker introuvable` dans `node@…:/workspace` | Tu es dans le dev container. Lance le script depuis un terminal de ta machine.                                |
| Zed : `Failed to start dev container: NotInValidProject`     | Zed a ouvert le dossier parent. Ouvre `hackathon-app` lui-même ([section 4](#4-coder-dans-le-dev-container)). |
| `port is already allocated`                                  | Un autre programme utilise 3000, 5173 ou 5433 : arrête-le, ou change le port dans `compose.yml`.              |
| Un changement de `db/init/*.sql` n'est pas pris en compte    | Ces fichiers ne sont joués qu'au premier démarrage : [réinitialise la base](#réinitialiser-la-base).          |

### Données Data/IA

| Symptôme                                                 | Cause et solution                                                                       |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `origin: "csv_fallback"` et `/health` → `down`           | Le tunnel ngrok est coupé ou a changé d'URL : demande la nouvelle à l'équipe Data/IA.   |
| `origin: "csv_fallback"` et `/health` → `non_configuree` | `DATA_AI_URL` est vide dans `api/.env`.                                                 |
| Logs : `bascule sur le CSV : erreur HTTP 401`            | `DATA_AI_KEY` ne correspond pas à la clé de l'équipe Data/IA.                           |
| Logs : `bascule sur le CSV : format inattendu`           | Data/IA a changé son format : adapter `api/app/clients/data_trends.py` et ses fixtures. |
| `POST /simulate` → `503`                                 | Repli CSV : la simulation a besoin du modèle Data/IA.                                   |

### Cloud Run

| Symptôme                                              | Cause et solution                                                                                                                          |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `tofu apply` : image `app:<tag>` introuvable          | L'image n'a pas été poussée : `docker push` avant `apply` (premier déploiement, [section 7](#7-déploiement-sur-google-cloud-run) étape 4). |
| `tofu apply` : `db-f1-micro` refusé                   | Édition Enterprise Plus : `edition = "ENTERPRISE"` doit rester dans `infra/database.tf`.                                                   |
| Erreur `relation "data_issues" does not exist`        | Schéma non joué sur Cloud SQL : étape 5 de la [section 7](#7-déploiement-sur-google-cloud-run).                                            |
| `origin: "csv_fallback"` en production                | `data` injoignable ou clé refusée : journaux de `data` et de `app` dans la console.                                                        |
| `too many connections` / `remaining connection slots` | Plus d'instances `app` que la base n'en supporte : voir la fin de la [section 7](#7-déploiement-sur-google-cloud-run).                     |
| Page blanche sur `/`, l'API répond                    | Image construite sans le front : toujours `--target prod` depuis la racine du dépôt.                                                       |

---

## 11. Sécurité

- **Jamais de `.env` dans git** (voir `.gitignore`). Seul `api/.env.example` est commité, sans vraie valeur.
- **Sur Cloud Run**, les secrets sont générés par OpenTofu et lus dans Secret Manager ; chaque service a son compte de service, avec le strict nécessaire ([ADR 0020](docs/adr/0020-cloud-sql-opentofu.md)). L'état OpenTofu (mots de passe compris) vit dans un bucket privé, jamais dans git.
- **Identifiants PostgreSQL `app` / `app`** (`compose.yml`) : dev uniquement, ports publiés sur `127.0.0.1`. Ne les réutilise pas ailleurs.
- **Dev container sans Docker**, volontairement : monter le socket Docker donnerait un accès root à ta machine.
