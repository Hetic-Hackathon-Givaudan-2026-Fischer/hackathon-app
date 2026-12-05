# 0024. Déployer sur Google Cloud (Cloud Run et Cloud SQL), décrit en OpenTofu

- Statut : acceptée
- Date : 2026-12-04
- Décideurs : Arnaud Fischer

Remplace [0019](0019-deploiement-cloud-run.md), [0020](0020-cloud-sql-opentofu.md) et [0021](0021-ollama-sidecar-cloud-run.md). Ils restent comme historique, mais c'est cet ADR qui fait foi.

## Contexte

- **0 €** : le hackathon n'a pas de budget. L'essai GCP donne 300 € de crédit pendant 90 jours (du 2026-12-02 au 2027-03-02).
- **Conteneurs** : [`compose.yml`](../../compose.yml) lance `api` (port 3000), `web` (Vite), `data` (image GHCR `matcha-data`, port 8000), `ollama` (CPU, modèle `qwen2.5:1.5b`, ~1 Go) et `db` (`postgres:17`).
- **API et front** : le front appelle `/api/v1/...` sur la même origine.
- **Données** : une seule table chez nous (`data_issues`). Le schéma vient de `db/init/*.sql`. Le reste vient de Data/IA ou des CSV.
- **Secrets** : `DATABASE_URL` et `DATA_AI_KEY` (la même clé s'appelle `API_KEY` côté `data`).
- **IA** : Ollama a besoin d'environ 4 Go de RAM. Un LLM sur CPU répond en 10 à 80 s. `DATA_AI_LLM_TIMEOUT_SECONDS` vaut 180 s.
- **Jury** : il faut une URL publique, facile d'accès, qui tienne **plus d'un mois** après le hackathon.
- **Équipe** : une seule personne côté technique, qui connaît déjà les bases de GCP.
- **Givaudan** : l'infrastructure doit pouvoir durer après le hackathon. Les données doivent être hébergées en Europe (RGPD).

## Critères

Éliminatoires :

1. 0 € pendant le hackathon.
2. Conteneurs, y compris l'image `matcha-data` et Ollama (4 Go de RAM).
3. PostgreSQL managé.
4. Région en Europe (RGPD).
5. Secrets hors du dépôt.

Pondérés (note de 1 à 3) :

| Critère                                           | Poids |
| ------------------------------------------------- | ----- |
| Simplicité : un fournisseur, une doc, une console | 3     |
| Pérennité pour Givaudan : fournisseur reconnu     | 3     |
| Coût après l'essai                                | 2     |
| Portabilité : infrastructure rejouable, libre     | 2     |
| Compétences de l'équipe                           | 1     |

## Options

1. **Vercel (front) + Cloud Run (API, `data`, Ollama) + Supabase (base)** : un compte GCP reste nécessaire pour l'IA. Cela fait trois fournisseurs, trois consoles et trois jeux de secrets pour une seule personne. Le projet Supabase gratuit est mis en pause après une semaine sans activité, alors que l'URL doit tenir plus d'un mois (offre gratuite Supabase).
2. **FastAPI Cloud + Supabase** : écartée sur le critère 2. L'offre Hobby (0 $, relevée le 2026-12-04) donne 3 apps, des instances Nano (0.1 CPU / 500 MiB) et 3 réplicas au plus : impossible d'y faire tourner Ollama, donc l'IA aurait été limitée au cache. Des instances plus grosses sont arrivées le 2026-12-03, après la décision, et elles sont payantes.
3. **GCP seul : Cloud Run + Cloud SQL + Artifact Registry + Secret Manager, décrits en OpenTofu** : un seul fournisseur, en `europe-west1`, payé par le crédit de l'essai. Ensuite, Cloud SQL `db-f1-micro` coûte environ 10 €/mois et Cloud Run ne coûte rien au repos.

| Critère (poids)    | 1. Vercel + Cloud Run + Supabase | 2. FastAPI Cloud + Supabase | 3. GCP + OpenTofu |
| ------------------ | -------------------------------- | --------------------------- | ----------------- |
| Simplicité (3)     | 1                                | 2                           | 3                 |
| Pérennité (3)      | 2                                | 1                           | 3                 |
| Coût après (2)     | 3                                | 2                           | 1                 |
| Portabilité (2)    | 2                                | 1                           | 3                 |
| Compétences (1)    | 2                                | 3                           | 3                 |
| **Total (sur 33)** | **21**                           | éliminée (18)               | **29**            |

AWS, Azure, Scaleway et OVH n'ont pas été étudiés : OpenTofu permet de changer de fournisseur plus tard.

## Décision

Nous choisissons l'option 3. Un seul fournisseur, reconnu et bien documenté, héberge la base et l'app au même endroit, en Europe. C'est aussi la base la plus solide pour une infrastructure durable chez Givaudan. **OpenTofu** plutôt que Terraform : il lit le même HCL et utilise le même provider `google`, mais il est sous licence libre MPL, alors que Terraform a changé plusieurs fois de licence (aujourd'hui BSL). `tofu apply` recrée tout, où et quand on veut.

Région `europe-west1`. Tout est dans [`infra/`](../../infra/) :

| Brique    | Hébergement                                                                                                                 | Fichier       |
| --------- | --------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `app`     | Cloud Run, `api/Dockerfile` cible `prod`. Sert le front sur `/` (`app.frontend`) et l'API sur `/api/*`. 1 instance au plus. | `run.tf`      |
| `data`    | Cloud Run, `matcha-data` copiée de GHCR. Protégé par `API_KEY`. 2 instances au plus.                                        | `run.tf`      |
| `ollama`  | Sidecar de `data`, joint sur `127.0.0.1:11434`, jamais exposé. Modèle inclus dans l'image (4 vCPU, 4 Go).                   | `run.tf`      |
| Base      | Cloud SQL PostgreSQL 17, édition `ENTERPRISE`, `db-f1-micro` (25 connexions), base et utilisateur `app`.                    | `database.tf` |
| Images    | Artifact Registry `hackathon`, créé par OpenTofu : `app`, `ollama`, `matcha-data`.                                          | `registry.tf` |
| Secrets   | Secret Manager : `database-url` et `data-ai-key`, générés par OpenTofu (`random_password`).                                 | `secrets.tf`  |
| État tofu | Bucket GCS versionné et privé. C'est la seule ressource créée à la main.                                                    | —             |

Règles :

- Toujours garder les routes sous `/api` : `app` sert le front sur `/`.
- `app` reste à 1 instance au plus (15 connexions sur 25). Au-delà, passer en `db-g1-small`.
- Cloud Run refuse de mélanger `ghcr.io` et Artifact Registry dans un même service. Toujours copier `matcha-data` dans le registry ; son tag est `data_image_tag` dans `variables.tf`.
- Base : connexion chiffrée (`ssl_mode = ENCRYPTED_ONLY`), aucun réseau autorisé. Trivy (`security.yml`) analyse aussi `infra/`.
- `.terraform.lock.hcl` est commité ; `.terraform/`, `*.tfstate*` et `terraform.tfvars` sont ignorés.

IAM (moindre privilège, [`infra/iam.tf`](../../infra/iam.tf)) :

| Identité                    | Rôles                                                         | Portée                                   |
| --------------------------- | ------------------------------------------------------------- | ---------------------------------------- |
| `run-app` (service `app`)   | `roles/cloudsql.client`, `roles/secretmanager.secretAccessor` | projet ; `database-url` et `data-ai-key` |
| `run-data` (service `data`) | `roles/secretmanager.secretAccessor`                          | `data-ai-key` seulement                  |
| `allUsers`                  | `roles/run.invoker`                                           | services `app` et `data`                 |
| Équipe (`viewers`)          | `roles/viewer`                                                | projet                                   |
| Propriétaire                | `roles/owner`, donné à la création du projet, hors OpenTofu   | projet                                   |

- Uniquement des liaisons additives (`google_*_iam_member`). Jamais `google_project_iam_policy` ni `_binding` : ils remplacent toute la politique du projet.
- Le compte de service par défaut de Compute Engine (rôle Éditeur) n'est utilisé par aucun service.

## Stratégie de déploiement

- **Déclenchement** : `main` = prod, seul environnement déployé. `develop` sert de staging : une branche d'intégration, sans déploiement. Chaque push sur `main` lance le trigger Cloud Build (déploiement continu, configuré dans la console Cloud Run), qui reconstruit `app` et la redéploie. Les workflows GitHub (`ci.yml`, `tests.yml`, `security.yml`) tournent **en parallèle** : le déploiement ne les attend pas. Toujours passer par une PR `develop` → `main` avec une CI verte.
- **Infrastructure** : seul le propriétaire lance `tofu apply`, depuis sa machine, jamais en CI. Le premier déploiement se fait avec `-var app_image_tag=<sha>` ; ensuite, OpenTofu ignore l'image de `app` (`ignore_changes`). Les images `ollama` (`infra/ollama/Dockerfile`) et `matcha-data` sont construites ou copiées, puis poussées à la main (`docker push`, README §7). OpenTofu ne fait que les référencer.
- **Secrets** : ils sont générés par OpenTofu et rangés dans Secret Manager. Ils sont injectés dans les services Cloud Run et lus par leurs comptes de service (IAM ci-dessus). Pour en changer un : console Secret Manager / Cloud Run, ou `tofu apply`. Ils figurent aussi dans l'état OpenTofu, qui vit dans un bucket privé. Jamais dans le dépôt, une image ou une ligne de commande.
- **Base** : l'instance est créée par OpenTofu. Le schéma `db/init/*.sql` est joué **à la main**, une fois, dans Cloud SQL Studio ou avec `gcloud sql connect` (README §7). Les sauvegardes sont quotidiennes à 03:00 et la base a `deletion_protection`.
- **IA** : les prévisions passent par le cache CSV ([0016](0016-previsions-cache-ia-data.md)) quand `data` ne répond pas. Les textes du LLM ne sont jamais mis en cache chez nous ([0014](0014-insight-ia-generative.md)). `data` les garde en mémoire, et ils sont perdus à l'arrêt de son instance. Le modèle est inclus dans l'image `ollama` : rien n'est téléchargé au démarrage.
- **Vérification et retour arrière** : vérifier `GET /api/v1/health` après chaque déploiement. Cloud Run garde les révisions précédentes : pour revenir en arrière, renvoyer le trafic vers l'une d'elles (console, ou `gcloud run services update-traffic app --to-revisions=<révision>=100`). Pour la base : restauration depuis une sauvegarde Cloud SQL.

## Conséquences

- Positives :
  - un seul fournisseur et une seule console ;
  - une URL, même origine, pas de CORS ;
  - une infrastructure rejouable, relue en PR et sous licence libre ;
  - des secrets jamais saisis à la main ;
  - des textes rédigés par le LLM en production ;
  - aucun coût au repos (`min_instance_count = 0`).
- Négatives, à accepter :
  - **Expiration** : l'essai se termine le 2027-03-02, ou plus tôt si le crédit est épuisé. Ensuite, environ 10 €/mois pour Cloud SQL, plus le temps CPU de Cloud Run.
  - **Veille** : démarrage à froid de quelques secondes sur `app` (mettre `app_min_instances = 1` le jour d'une démo, puis 0). La première question à l'IA après un démarrage à froid prend 30 à 60 s.
  - Le déploiement n'attend pas la CI.
  - Les images Ollama et Data/IA se poussent à la main.
  - Une seule instance `app`.
  - Les mots de passe sont présents dans l'état OpenTofu.
  - Le front, Swagger et `data` sont publics.
- À revoir si :
  - l'essai se termine sans budget : retour à une base gratuite, à mettre en regard de la pause Supabase ;
  - le trafic dépasse une instance (`db-g1-small`) ;
  - le déploiement doit attendre la CI (déploiement lancé depuis GitHub Actions, nouvel ADR) ;
  - `data` doit devenir privé (`run.invoker` donné à `run-app` seulement : changement de code) ;
  - l'IA est trop lente (GPU L4) ;
  - Givaudan reprend l'infrastructure sur un autre fournisseur (nouveau provider OpenTofu).
