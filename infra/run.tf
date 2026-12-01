# API Data/IA, sans Ollama : textes calculés (ADR 0019)
resource "google_cloud_run_v2_service" "data" {
  name                = "data"
  location            = var.region
  deletion_protection = false # sans état : tofu doit pouvoir le recréer

  template {
    service_account = google_service_account.run["data"].email

    scaling {
      max_instance_count = 2
    }

    containers {
      image = var.data_image

      ports {
        container_port = 8000
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "1Gi"
        }
      }

      env {
        name = "API_KEY"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.this["data-ai-key"].secret_id
            version = "latest"
          }
        }
      }
    }
  }

  # Le service démarre seulement si son compte lit déjà le secret
  depends_on = [google_secret_manager_secret_iam_member.readers, google_secret_manager_secret_version.this]
}

# API FastAPI + front (app.frontend), base par le connecteur Cloud SQL
resource "google_cloud_run_v2_service" "app" {
  name                = "app"
  location            = var.region
  deletion_protection = false

  template {
    service_account = google_service_account.run["app"].email

    scaling {
      min_instance_count = var.app_min_instances
      # 15 connexions par instance (pool SQLAlchemy) : 1 seule sur db-f1-micro (25)
      max_instance_count = 1
    }

    volumes {
      name = "cloudsql"
      cloud_sql_instance {
        instances = [google_sql_database_instance.main.connection_name]
      }
    }

    containers {
      image = "${local.registry}/app:${var.app_image_tag}"

      ports {
        container_port = 3000
      }

      volume_mounts {
        name       = "cloudsql"
        mount_path = "/cloudsql"
      }

      env {
        name  = "DATA_AI_URL"
        value = google_cloud_run_v2_service.data.uri
      }

      dynamic "env" {
        for_each = { DATABASE_URL = "database-url", DATA_AI_KEY = "data-ai-key" }
        content {
          name = env.key
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.this[env.value].secret_id
              version = "latest"
            }
          }
        }
      }
    }
  }

  # Image, labels et client posés par le trigger Cloud Build (push sur main) : tofu ne les remet pas en arrière
  lifecycle {
    ignore_changes = [template[0].containers[0].image, template[0].labels, client, client_version]
  }

  depends_on = [
    google_project_iam_member.app_cloudsql,
    google_secret_manager_secret_iam_member.readers,
    google_secret_manager_secret_version.this,
  ]
}
