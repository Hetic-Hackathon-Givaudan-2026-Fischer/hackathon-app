# Images app et ollama (modèle inclus) : Data/IA est tirée directement de GHCR (publique)
resource "google_artifact_registry_repository" "hackathon" {
  repository_id = "hackathon"
  location      = var.region
  format        = "DOCKER"

  depends_on = [google_project_service.this]
}

locals {
  registry = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.hackathon.repository_id}"
}
