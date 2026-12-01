# Règles IAM de l'ADR 0020 : moindre privilège, liaisons additives uniquement.
# Jamais de google_project_iam_policy ni de google_project_iam_binding : ils
# remplacent toute la politique du projet (rôle du propriétaire compris).

# Un compte par service : data n'a aucun accès à notre base
resource "google_service_account" "run" {
  for_each = toset(["app", "data"])

  account_id   = "run-${each.key}"
  display_name = "Cloud Run ${each.key}"

  depends_on = [google_project_service.this]
}

resource "google_project_iam_member" "app_cloudsql" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = google_service_account.run["app"].member
}

locals {
  # Chaque compte ne lit que ses secrets
  secret_readers = {
    "app/database-url" = { account = "app", secret = "database-url" }
    "app/data-ai-key"  = { account = "app", secret = "data-ai-key" }
    "data/data-ai-key" = { account = "data", secret = "data-ai-key" }
  }
}

resource "google_secret_manager_secret_iam_member" "readers" {
  for_each = local.secret_readers

  secret_id = google_secret_manager_secret.this[each.value.secret].id
  role      = "roles/secretmanager.secretAccessor"
  member    = google_service_account.run[each.value.account].member
}

# Public : dashboard (comme sur Vercel) ; data protégée par sa clé API
resource "google_cloud_run_v2_service_iam_member" "public" {
  for_each = {
    app  = google_cloud_run_v2_service.app.name
    data = google_cloud_run_v2_service.data.name
  }

  location = var.region
  name     = each.value
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_project_iam_member" "viewers" {
  for_each = toset(var.viewers)

  project = var.project_id
  role    = "roles/viewer"
  member  = "user:${each.key}"
}
