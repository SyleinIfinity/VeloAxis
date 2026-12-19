terraform {
  required_version = ">= 1.6"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
  }
}

variable "name" { type = string }
variable "region" { type = string }
variable "image" { type = string }
variable "service_account_email" { type = string }

resource "google_cloud_run_v2_service" "this" {
  name     = var.name
  location = var.region

  template {
    service_account = var.service_account_email
    containers {
      image = var.image
    }
  }
}

output "uri" { value = google_cloud_run_v2_service.this.uri }
