locals {
  # Construite depuis infra/ollama/Dockerfile (README §7) ; changer le tag à chaque nouvelle image
  ollama_image = "${local.registry}/ollama:0.5.7-qwen2.5-1.5b"
}

# API Data/IA + Ollama en sidecar (ADR 0021) : Data/IA le joint sur 127.0.0.1:11434,
# sa valeur par défaut. Ollama n'est pas exposé, aucun réseau ni IAM à ajouter.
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
      name = "data"
      # Copie de GHCR : Cloud Run refuse de mélanger ghcr.io et Artifact Registry dans un service (ADR 0021)
      image      = "${local.registry}/matcha-data:${var.data_image_tag}"
      depends_on = ["ollama"]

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

    # LLM sur processeur : 4 vCPU pour ~10-25 s par réponse ; modèle (~1 Go) chargé en mémoire
    containers {
      name  = "ollama"
      image = local.ollama_image

      resources {
        limits = {
          cpu    = "4"
          memory = "4Gi"
        }
      }

      # data ne démarre qu'une fois Ollama à l'écoute
      startup_probe {
        tcp_socket {
          port = 11434
        }
        period_seconds    = 2
        failure_threshold = 30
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
