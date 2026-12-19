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
variable "zone" { type = string }
variable "machine_type" { type = string }
variable "subnetwork" { type = string }
variable "service_account_email" { type = string }
variable "image" { type = string }

resource "google_compute_instance" "this" {
  name         = var.name
  zone         = var.zone
  machine_type = var.machine_type

  boot_disk {
    initialize_params {
      image = var.image
    }
  }

  network_interface {
    subnetwork = var.subnetwork
  }

  service_account {
    email  = var.service_account_email
    scopes = ["cloud-platform"]
  }
}

output "name" { value = google_compute_instance.this.name }
