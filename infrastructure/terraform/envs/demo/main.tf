terraform {
  required_version = ">= 1.6"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
  }
}

# The environment uses explicitly selected module instances. Import existing
# resources before introducing module blocks that refer to them.
locals {
  environment = "demo"
}

output "environment" {
  value = local.environment
}
