variable "project_id" {
  description = "Projet GCP"
  type        = string
}

variable "region" {
  description = "Région de Cloud Run, Cloud SQL et Artifact Registry"
  type        = string
  default     = "europe-west1"
}

variable "app_image_tag" {
  description = "Tag de l'image app du premier déploiement ; ensuite ignoré (trigger Cloud Build)"
  type        = string
  default     = "init"
}

variable "app_min_instances" {
  description = "Instances app toujours démarrées : 1 un jour de démo (pas de démarrage à froid), 0 sinon"
  type        = number
  default     = 0
}

variable "data_image" {
  description = "Image Data/IA, publique sur GHCR : même tag que le service data de compose.yml"
  type        = string
  default     = "ghcr.io/hetic-hackathon-givaudan-2026-fischer/matcha-data:2.1.0"
}

variable "db_tier" {
  description = "Machine Cloud SQL : db-f1-micro = 25 connexions, db-g1-small = 50"
  type        = string
  default     = "db-f1-micro"
}

variable "viewers" {
  description = "E-mails de l'équipe en lecture seule sur le projet (consoles, journaux)"
  type        = list(string)
  default     = []
}
