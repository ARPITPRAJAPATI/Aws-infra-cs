output "vpc_id" {
  description = "VPC ID (Mumbai ap-south-1)"
  value       = aws_vpc.main.id
}

output "nat_gateway_public_ip" {
  description = "NAT Gateway Elastic IP (outbound IP of private EC2s)"
  value       = aws_eip.nat.public_ip
}

output "alb_dns_name" {
  description = "Application Load Balancer DNS name"
  value       = aws_lb.booking.dns_name
}

output "booking_url" {
  description = "Live Booking Engine URL"
  value       = "https://${var.booking_subdomain}"
}

output "rds_endpoint" {
  description = "RDS hostname (set as GitHub repo variable RDS_ENDPOINT)"
  value       = aws_db_instance.booking.address
}

output "ecr_repository_url" {
  description = "ECR repository URL (Mumbai)"
  value       = aws_ecr_repository.booking.repository_url
}

output "github_deploy_role_arn" {
  description = "GitHub OIDC role ARN (set as GitHub repo variable AWS_BOOKING_ROLE_ARN)"
  value       = aws_iam_role.github_deploy.arn
}

output "cloudfront_domain" {
  description = "CloudFront test domain (verify HTTP 200 before removing Amplify!)"
  value       = var.enable_cloudfront ? aws_cloudfront_distribution.static[0].domain_name : "disabled"
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID (for cache invalidation)"
  value       = var.enable_cloudfront ? aws_cloudfront_distribution.static[0].id : "disabled"
}
