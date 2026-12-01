resource "google_sql_database_instance" "main" {
  name                = "hackathon-db"
  database_version    = "POSTGRES_17"
  region              = var.region
  deletion_protection = true # la base porte les signalements (data_issues)

  settings {
    # PostgreSQL 16+ : Enterprise Plus par défaut, sans machines partagées
    edition = "ENTERPRISE"
    tier    = var.db_tier

    # IP publique sans réseau autorisé : seuls le connecteur Cloud SQL (Cloud Run,
    # contrôlé par IAM) et Cloud SQL Studio y accèdent. IP privée : VPC et peering
    # à gérer, hors de la simplicité visée (ADR 0020)
    # trivy:ignore:GCP-0017
    ip_configuration {
      ipv4_enabled = true
      ssl_mode     = "ENCRYPTED_ONLY"
    }

    backup_configuration {
      enabled    = true
      start_time = "03:00"
    }
  }

  depends_on = [google_project_service.this]
}

resource "google_sql_database" "app" {
  name     = "app"
  instance = google_sql_database_instance.main.name
}

# Sans caractères spéciaux : il entre tel quel dans DATABASE_URL
resource "random_password" "db" {
  length  = 32
  special = false
}

resource "google_sql_user" "app" {
  name     = "app"
  instance = google_sql_database_instance.main.name
  password = random_password.db.result
}
