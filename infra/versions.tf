# Infrastructure GCP de l'app (ADR 0019 et 0020), avec OpenTofu.
# État dans un bucket GCS créé à la main (README §7) :
#   tofu init -backend-config="bucket=<PROJET>-tfstate"
terraform {
  required_version = ">= 1.8"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  backend "gcs" {
    prefix = "prod"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}
