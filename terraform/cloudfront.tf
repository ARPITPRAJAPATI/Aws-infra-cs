# --- Reuse existing empty private S3 bucket (ap-south-1) ---
data "aws_s3_bucket" "static" {
  count  = var.enable_cloudfront ? 1 : 0
  bucket = var.static_bucket_name
}

# --- 1. Origin Access Control (OAC — S3 stays 100% PRIVATE!) ---
resource "aws_cloudfront_origin_access_control" "static" {
  count                             = var.enable_cloudfront ? 1 : 0
  name                              = "nf-static-oac"
  description                       = "Allow only CloudFront to read private S3 static bucket"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# --- 2. CloudFront Distribution (custom domain + us-east-1 ACM cert) ---
resource "aws_cloudfront_distribution" "static" {
  aliases             = [var.agency_subdomain]
  count               = var.enable_cloudfront ? 1 : 0
  enabled             = true
  is_ipv6_enabled     = true
  default_root_object = "index.html"
  price_class         = "PriceClass_200" # Includes India edge locations!

  origin {
    domain_name              = data.aws_s3_bucket.static[0].bucket_regional_domain_name
    origin_id                = "nf-s3-static"
    origin_access_control_id = aws_cloudfront_origin_access_control.static[0].id
  }

  default_cache_behavior {
    target_origin_id       = "nf-s3-static"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true

    # Official AWS Managed Policy: CachingOptimized
    cache_policy_id = "658327ea-f89d-4fab-a63d-7e88639e58f6"
  }

  # SPA fallback (React routes -> index.html)
  custom_error_response {
    error_code         = 403
    response_code      = 200
    response_page_path = "/index.html"
  }

  custom_error_response {
    error_code         = 404
    response_code      = 200
    response_page_path = "/index.html"
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.cloudfront[0].certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  tags = { Name = "nf-static-cdn" }
}

# --- 3. S3 Bucket Policy (ONLY this exact CloudFront distribution can read!) ---
resource "aws_s3_bucket_policy" "static_oac" {
  count  = var.enable_cloudfront ? 1 : 0
  bucket = data.aws_s3_bucket.static[0].id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "AllowCloudFrontServicePrincipalReadOnly"
      Effect    = "Allow"
      Principal = { Service = "cloudfront.amazonaws.com" }
      Action    = "s3:GetObject"
      Resource  = "${data.aws_s3_bucket.static[0].arn}/*"
      Condition = {
        StringEquals = {
          "AWS:SourceArn" = aws_cloudfront_distribution.static[0].arn
        }
      }
    }]
  })
}

# --- 4. Route 53 Alias Record: navya-foundry.ashu-works.tech -> CloudFront ---
resource "aws_route53_record" "agency_cdn" {
  count           = var.enable_cloudfront ? 1 : 0
  allow_overwrite = true
  zone_id         = data.aws_route53_zone.main.zone_id
  name            = var.agency_subdomain
  type            = "A"

  alias {
    name                   = aws_cloudfront_distribution.static[0].domain_name
    zone_id                = aws_cloudfront_distribution.static[0].hosted_zone_id
    evaluate_target_health = false
  }
}