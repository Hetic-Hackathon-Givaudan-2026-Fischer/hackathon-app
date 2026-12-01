# Clé partagée : X-API-Key envoyée par app (DATA_AI_KEY), exigée par data (API_KEY)
resource "random_password" "data_ai_key" {
  length  = 43
  special = false
}

locals {
  # Socket Unix du connecteur Cloud SQL ; core/config.py choisit asyncpg
  secret_values = {
    "database-url" = "postgres://${google_sql_user.app.name}:${random_password.db.result}@/${google_sql_database.app.name}?host=/cloudsql/${google_sql_database_instance.main.connection_name}"
    "data-ai-key"  = random_password.data_ai_key.result
  }
}

resource "google_secret_manager_secret" "this" {
  for_each = toset(["database-url", "data-ai-key"])

  secret_id = each.key
  replication {
    auto {}
  }

  depends_on = [google_project_service.this]
}

resource "google_secret_manager_secret_version" "this" {
  for_each = google_secret_manager_secret.this

  secret      = each.value.id
  secret_data = local.secret_values[each.key]
}
