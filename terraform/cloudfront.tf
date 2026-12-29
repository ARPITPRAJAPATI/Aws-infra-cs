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

# --- 2. CloudFront Distribution (tests account unlock on *.cloudfront.net first!) ---
resource "aws_cloudfront_distribution" "static" {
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

  # Day-1: default *.cloudfront.net cert (no clash with Amplify!)
  # After removing domain from Amplify, swap to aliases + ACM us-east-1 cert.
  viewer_certificate {
    cloudfront_default_certificate = true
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