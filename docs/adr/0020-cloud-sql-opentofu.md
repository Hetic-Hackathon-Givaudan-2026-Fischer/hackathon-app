# 0020. Héberger la base sur Cloud SQL et décrire l'infrastructure GCP en OpenTofu

- Statut : remplacée par [0024](0024-prod-deploiement.md)
- Date : 2026-12-01
- Décideurs : Arnaud Fischer

## Contexte

L'[ADR 0019](0019-deploiement-cloud-run.md) déploie sur Cloud Run, avec une base Supabase (gratuite) et une configuration faite à la main (`gcloud`, `docker push`). Faits nouveaux :

- Le projet GCP est sur l'essai gratuit : 300 € de crédit pendant 90 jours. Une instance Cloud SQL PostgreSQL `db-f1-micro` coûte environ 10 €/mois, couverts par le crédit.
- Cloud Run se connecte à Cloud SQL sans réseau à configurer : l'instance est montée en socket Unix sous `/cloudsql/<connexion>`. SQLAlchemy + asyncpg l'acceptent sous la forme `postgres://user:mdp@/base?host=/cloudsql/<connexion>` ; `to_async_url` (`core/config.py`) ne touche que le schéma.
- En PostgreSQL 16 et plus, Cloud SQL crée par défaut une instance Enterprise Plus, sans machines partagées (`db-f1-micro`, `db-g1-small`) : l'édition `ENTERPRISE` doit être demandée.
- Une `db-f1-micro` accepte 25 connexions ; chaque instance de l'API en ouvre jusqu'à 15 (pool SQLAlchemy par défaut).
- Cloud Run tire directement les images **publiques** de GHCR ; `matcha-data` l'est (vérifié le 2026-12-01). ~~Tirée directement~~ Copiée dans Artifact Registry depuis l'[ADR 0021](0021-ollama-sidecar-cloud-run.md) : Cloud Run refuse de mélanger `ghcr.io` et une autre source dans un même service.
- Une configuration faite à la main ne se rejoue pas : rien ne garantit qu'un nouveau projet GCP soit identique.
- FastAPI (0.162, déjà dans `uv.lock`) sert un build de front avec `app.frontend()`, qui remplace le `StaticFiles` prévu par l'ADR 0019.
- IAM : sans compte de service précisé, Cloud Run utilise celui de Compute Engine, qui a le rôle Éditeur sur tout le projet. Un compte partagé par `app` et `data` donnerait à Data/IA l'accès à notre base. Un bucket créé dans le projet est lisible par ses lecteurs (`projectViewer`) par défaut ; l'état OpenTofu contient les mots de passe.

## Options

1. Supabase et commandes `gcloud` (ADR 0019) : gratuit sans limite de durée. Inconvénients : un second fournisseur, une configuration non rejouable.
2. Cloud SQL et commandes `gcloud` : tout dans GCP. Inconvénients : payant après l'essai ; configuration non rejouable.
3. Cloud SQL et Terraform dans `infra/` : tout dans GCP, rejouable. Inconvénient : licence BSL, pas libre.
4. Cloud SQL et OpenTofu dans `infra/` : identique à l'option 3 (même langage HCL, même provider `google`), sous licence libre MPL. Inconvénients : un outil de plus à installer ; un état à stocker.

## Décision

Nous choisissons l'option 4 parce qu'elle rassemble tout chez un seul fournisseur, déjà payé par le crédit, et qu'une commande (`tofu apply`) recrée l'ensemble. Elle complète l'ADR 0019 sur ces points :

| Sujet         | ADR 0019                        | Désormais                                                                                                                             |
| ------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Base          | Supabase, schéma joué à la main | Cloud SQL PostgreSQL 17, édition `ENTERPRISE`, `db-f1-micro`, base et utilisateur `app` ; schéma joué à la main.                      |
| Configuration | commandes `gcloud`              | Fichiers OpenTofu dans `infra/` ; état dans un bucket GCS versionné, seule ressource créée à la main.                                 |
| Déploiement   | `gcloud run deploy`             | Premier : `tofu apply -var app_image_tag=<sha>`. Ensuite : trigger Cloud Build sur `main` ; `tofu` ignore l'image (`ignore_changes`). |
| Image Data/IA | copiée dans Artifact Registry   | ~~Tirée directement de GHCR (publique).~~ Copiée dans Artifact Registry ([ADR 0021](0021-ollama-sidecar-cloud-run.md)).               |
| Instances     | `app` : 3 au plus               | `app` : 1 au plus (15 connexions sur 25) ; plus : passer en `db-g1-small` (50).                                                       |
| Front         | `StaticFiles(html=True)`        | `app.frontend("/", directory=…)`, ajouté seulement si le build est présent (absent en dev et en test).                                |
| Identité      | compte de service par défaut    | Un compte de service par service, avec le strict nécessaire (règles IAM ci-dessous).                                                  |

Règles :

- Mots de passe (base, clé Data/IA) générés par OpenTofu (`random_password`) et rangés dans Secret Manager. Ils sont aussi dans l'état : bucket privé, jamais d'état local commité.
- Connexion chiffrée obligatoire (`ssl_mode = ENCRYPTED_ONLY`), aucun réseau autorisé, sauvegardes quotidiennes : exigences de Trivy (`security.yml`), qui analyse aussi `infra/`.
- `.terraform.lock.hcl` commité, `.terraform/` et `*.tfstate*` ignorés.

Règles IAM (moindre privilège), toutes dans `infra/iam.tf` :

| Identité                        | Rôles                                                          | Portée                                           |
| ------------------------------- | -------------------------------------------------------------- | ------------------------------------------------ |
| `run-app` (service `app`)       | `roles/cloudsql.client` ; `roles/secretmanager.secretAccessor` | projet ; secrets `database-url` et `data-ai-key` |
| `run-data` (service `data`)     | `roles/secretmanager.secretAccessor`                           | secret `data-ai-key` seulement                   |
| `allUsers`                      | `roles/run.invoker`                                            | services `app` et `data`                         |
| Membres de l'équipe (`viewers`) | `roles/viewer` (consoles, journaux, métriques)                 | projet                                           |
| Propriétaire du projet          | `roles/owner`, donné à la création du projet, hors OpenTofu    | projet                                           |

- Seul le propriétaire lance `tofu apply`. Un second déployeur reçoit `roles/owner` dans la console (un compte Gmail doit accepter l'invitation, ce que l'API ne fait pas).
- Uniquement des liaisons additives (`google_*_iam_member`), jamais `google_project_iam_policy` ni `google_project_iam_binding` : ces ressources remplacent toute la politique du projet et peuvent retirer le rôle du propriétaire.
- Rôles donnés au plus près : un secret, pas tout Secret Manager.
- Bucket d'état : liaisons `projectViewer` retirées à sa création ; seuls les propriétaires lisent l'état.
- Le compte de service de Compute Engine n'est utilisé par aucun service.
- Adresses e-mail de l'équipe dans `infra/terraform.tfvars`, ignoré par git ; `terraform.tfvars.example` commité.

## Conséquences

- Positives : un seul fournisseur ; infrastructure rejouable et relue en pull request ; plus de copie d'image ; secrets jamais saisis à la main.
- Négatives, à accepter : ~10 €/mois après l'essai ; une seule instance `app` ; OpenTofu à installer ; mots de passe présents dans l'état.
- À revoir si : fin de l'essai sans budget (revenir à l'option 1) ; trafic au-delà d'une instance (`db-g1-small`, ou pool réduit) ; trigger Cloud Build à décrire dans `infra/` (aujourd'hui créé dans la console) ; `data` à fermer au public (`run.invoker` pour `run-app` seulement : `app` doit alors envoyer un jeton d'identité, changement de code) ; plus de mot de passe de base (authentification IAM de Cloud SQL : connecteur Python à ajouter).
