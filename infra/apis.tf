resource "google_project_service" "this" {
  for_each = toset(["run", "sqladmin", "artifactregistry", "secretmanager", "iam"])

  service = "${each.key}.googleapis.com"
  # Couper une API casse tout ce qui en dépend, même hors de ce dossier
  disable_on_destroy = false
}
