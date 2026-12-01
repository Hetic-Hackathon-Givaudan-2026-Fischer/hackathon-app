output "app_url" {
  description = "URL publique : front sur /, API sur /api"
  value       = google_cloud_run_v2_service.app.uri
}

output "data_url" {
  description = "URL de l'API Data/IA (clé API exigée)"
  value       = google_cloud_run_v2_service.data.uri
}

output "registry" {
  description = "Où pousser l'image app"
  value       = local.registry
}

output "db_instance" {
  description = "Instance Cloud SQL (gcloud sql connect, Cloud SQL Studio)"
  value       = google_sql_database_instance.main.name
}
