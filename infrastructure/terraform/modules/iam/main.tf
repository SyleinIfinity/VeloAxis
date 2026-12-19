terraform {
  required_version = ">= 1.6"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
  }
}

variable "account_id" { type = string }

resource "google_service_account" "this" {
  account_id = var.account_id
}

output "email" { value = google_service_account.this.email }
