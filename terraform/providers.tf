terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

# Main region: Mumbai (low latency for India!)
provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "navya-foundry"
      Environment = "prod"
      ManagedBy   = "terraform"
    }
  }
}

# Second region ONLY for CloudFront ACM certificate
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"

  default_tags {
    tags = {
      Project     = "navya-foundry"
      Environment = "prod"
      ManagedBy   = "terraform"
    }
  }
}