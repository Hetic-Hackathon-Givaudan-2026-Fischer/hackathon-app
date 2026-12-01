# PLAN : déployer sur Google Cloud Run

Plan de travail, à supprimer une fois le déploiement livré. La procédure durable est dans le [README §7](README.md#7-déploiement-sur-google-cloud-run) ; les décisions dans les ADR [0019](docs/adr/0019-deploiement-cloud-run.md) et [0020](docs/adr/0020-cloud-sql-opentofu.md).

## Fait (branche `dev/deployment-gcp`)

- [x] Front servi par FastAPI : étape `web` d'`api/Dockerfile`, `app.frontend()` dans `api/app/main.py`, `!web/tsconfig.json` dans `.dockerignore`, `fastapi>=0.162`. Image `prod` testée en local : `/` (front), `/assets/*`, `/api/v1/*`, `/api/docs`.
- [x] `infra/` (OpenTofu) : APIs, Artifact Registry, Cloud SQL, Secret Manager, IAM, Cloud Run. `tofu validate` et `trivy config` (HIGH, CRITICAL) passent.
- [x] Doc : README §1, §3, §5, §7, §10, §11 ; `AGENTS.md` ; ADR 0006, 0013 (remplacée), 0019, 0020.
- [x] Contrôles : ruff, pytest, `export_openapi --check`, ESLint, Prettier, build du front.

## À faire, sur ta machine (README §7)

- [x] Installer `gcloud` et `tofu`.
- [x] Étapes 1 à 3 : projet GCP, facturation, bucket d'état, `terraform.tfvars`, `tofu init`.
- [x] Étape 4 : registre, puis premier « déployer une nouvelle version ».
- [ ] Étape 5 : `db/init/*.sql` dans Cloud SQL Studio.
- [ ] Vérifier : `/api/v1/health`, dashboard avec `origin: data_ai`.
- [ ] Commiter `infra/.terraform.lock.hcl` s'il a changé après `tofu init`.
- [ ] Une fois Cloud Run en service : supprimer `vercel.json`, `.vercelignore`, `.vercel/`, la ligne `vercel.json` du README §5, et ce fichier.
