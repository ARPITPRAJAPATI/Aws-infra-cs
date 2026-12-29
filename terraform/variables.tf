variable "aws_region" {
  description = "Primary AWS region (Mumbai)"
  type        = string
  default     = "ap-south-1"
}

variable "azs" {
  description = "Two Availability Zones for HA"
  type        = list(string)
  default     = ["ap-south-1a", "ap-south-1b"]
}

variable "project" {
  type    = string
  default = "navya-foundry"
}

# --- Domain & DNS (reuses existing Route 53 Hosted Zone) ---
variable "domain_name" {
  type    = string
  default = "ashu-works.tech"
}

variable "route53_zone_id" {
  type    = string
  default = "Z00402132NOOQ7TQIJKV6"
}

variable "booking_subdomain" {
  type    = string
  default = "book.ashu-works.tech"
}

variable "agency_subdomain" {
  type    = string
  default = "navya-foundry.ashu-works.tech"
}

# --- Networking ---
variable "vpc_cidr" {
  type    = string
  default = "10.0.0.0/16"
}

variable "public_subnet_cidrs" {
  type    = list(string)
  default = ["10.0.1.0/24", "10.0.2.0/24"]
}

variable "private_app_subnet_cidrs" {
  type    = list(string)
  default = ["10.0.11.0/24", "10.0.12.0/24"]
}

variable "private_db_subnet_cidrs" {
  type    = list(string)
  default = ["10.0.21.0/24", "10.0.22.0/24"]
}

# --- Compute & Database ---
variable "ec2_instance_type" {
  type    = string
  default = "t3.micro"
}

variable "db_instance_class" {
  type    = string
  default = "db.t4g.micro"
}

variable "db_name" {
  type    = string
  default = "agency_booking"
}

variable "db_username" {
  type    = string
  default = "postgres"
}

# --- CI/CD ---
variable "ecr_repo_name" {
  type    = string
  default = "navya-booking-engine"
}

variable "github_oidc_sub" {
  description = "Immutable GitHub OIDC subject claim"
  type        = string
  default     = "repo:ARPITPRAJAPATI@93511649/Aws-infra-cs@1512829949:ref:refs/heads/main"
}

# --- Static Site (CloudFront test toggle) ---
variable "enable_cloudfront" {
  description = "Set true to create CloudFront OAC distribution"
  type        = bool
  default     = true
}

variable "static_bucket_name" {
  type    = string
  default = "navya-foundry-static-arpit01"
}

# --- Values that go ONLY in gitignored terraform.tfvars (NO defaults!) ---
variable "alert_email" {
  description = "Email for CloudWatch + Budget alerts"
  type        = string
  sensitive   = true
}

variable "db_password" {
  type      = string
  sensitive = true
}

variable "admin_api_key" {
  type      = string
  sensitive = true
}

variable "razorpay_webhook_secret" {
  type      = string
  sensitive = true
}

variable "razorpay_key_id" {
  type      = string
  sensitive = true
}

variable "razorpay_key_secret" {
  type      = string
  sensitive = true
}