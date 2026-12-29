# --- Reuse existing Route 53 Hosted Zone (Amplify records safe rahenge!) ---
data "aws_route53_zone" "main" {
  zone_id = var.route53_zone_id
}

# --- 1. ACM Wildcard Cert in Mumbai (ap-south-1) for ALB ---
resource "aws_acm_certificate" "alb" {
  domain_name               = var.domain_name
  subject_alternative_names = ["*.${var.domain_name}"]
  validation_method         = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "alb_cert_validation" {
  allow_overwrite = true
  zone_id         = data.aws_route53_zone.main.zone_id
  name            = tolist(aws_acm_certificate.alb.domain_validation_options)[0].resource_record_name
  type            = tolist(aws_acm_certificate.alb.domain_validation_options)[0].resource_record_type
  records         = [tolist(aws_acm_certificate.alb.domain_validation_options)[0].resource_record_value]
  ttl             = 60
}

resource "aws_acm_certificate_validation" "alb" {
  certificate_arn         = aws_acm_certificate.alb.arn
  validation_record_fqdns = [aws_route53_record.alb_cert_validation.fqdn]
}

# --- 2. ACM Cert in us-east-1 ONLY for CloudFront (global service rule!) ---
resource "aws_acm_certificate" "cloudfront" {
  count             = var.enable_cloudfront ? 1 : 0
  provider          = aws.us_east_1
  domain_name       = var.agency_subdomain
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "cf_cert_validation" {
  count           = var.enable_cloudfront ? 1 : 0
  allow_overwrite = true
  zone_id         = data.aws_route53_zone.main.zone_id
  name            = tolist(aws_acm_certificate.cloudfront[0].domain_validation_options)[0].resource_record_name
  type            = tolist(aws_acm_certificate.cloudfront[0].domain_validation_options)[0].resource_record_type
  records         = [tolist(aws_acm_certificate.cloudfront[0].domain_validation_options)[0].resource_record_value]
  ttl             = 60
}

resource "aws_acm_certificate_validation" "cloudfront" {
  count                   = var.enable_cloudfront ? 1 : 0
  provider                = aws.us_east_1
  certificate_arn         = aws_acm_certificate.cloudfront[0].arn
  validation_record_fqdns = [aws_route53_record.cf_cert_validation[0].fqdn]
}