# --- Latest Official Ubuntu 24.04 LTS AMI (works in ANY region!) ---
data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

# --- 1. Application Load Balancer (Public subnets) ---
resource "aws_lb" "booking" {
  name               = "nf-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = aws_subnet.public[*].id

  tags = { Name = "nf-alb" }
}

# --- 2. Target Group (EC2 port 3000 + /health check) ---
resource "aws_lb_target_group" "booking" {
  name     = "nf-tg-booking"
  port     = 3000
  protocol = "HTTP"
  vpc_id   = aws_vpc.main.id

  health_check {
    path                = "/health"
    protocol            = "HTTP"
    matcher             = "200"
    interval            = 30
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }

  tags = { Name = "nf-tg-booking" }
}

# --- 3. Listeners: HTTP:80 -> 301 Redirect -> HTTPS:443 (TLS 1.3) ---
resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.booking.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type = "redirect"
    redirect {
      port        = "443"
      protocol    = "HTTPS"
      status_code = "HTTP_301"
    }
  }
}

resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.booking.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = aws_acm_certificate_validation.alb.certificate_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.booking.arn
  }
}

# --- 4. Route 53 Alias Record: book.ashu-works.tech -> nf-alb ---
resource "aws_route53_record" "booking" {
  allow_overwrite = true
  zone_id         = data.aws_route53_zone.main.zone_id
  name            = var.booking_subdomain
  type            = "A"

  alias {
    name                   = aws_lb.booking.dns_name
    zone_id                = aws_lb.booking.zone_id
    evaluate_target_health = true
  }
}

# --- 5. Launch Template (NO SSH key, IMDSv2, encrypted gp3, NO drift!) ---
resource "aws_launch_template" "booking" {
  name_prefix   = "nf-lt-booking-"
  image_id      = data.aws_ami.ubuntu.id
  instance_type = var.ec2_instance_type

  iam_instance_profile {
    name = aws_iam_instance_profile.ec2_app.name
  }

  vpc_security_group_ids = [aws_security_group.ec2.id]

  metadata_options {
    http_endpoint = "enabled"
    http_tokens   = "required" # IMDSv2 only
  }

  credit_specification {
    cpu_credits = "standard" # No surprise T3 unlimited charges!
  }

  block_device_mappings {
    device_name = "/dev/sda1"
    ebs {
      volume_size           = 20
      volume_type           = "gp3"
      encrypted             = true
      delete_on_termination = true
    }
  }

  user_data = base64encode(<<-EOF
    #!/bin/bash
    set -euxo pipefail
    export DEBIAN_FRONTEND=noninteractive

    apt-get update -y
    apt-get install -y docker.io curl unzip
    systemctl enable --now docker

    curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o /tmp/awscliv2.zip
    unzip -q /tmp/awscliv2.zip -d /tmp
    /tmp/aws/install
    rm -rf /tmp/aws /tmp/awscliv2.zip

    mkdir -p /opt
    curl -fsSL "https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem" -o /opt/rds-global-bundle.pem

    REGION="${var.aws_region}"
    REGISTRY="${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.aws_region}.amazonaws.com"
    IMAGE="$REGISTRY/${var.ecr_repo_name}:latest"
    RDS_HOST="${aws_db_instance.booking.address}"

    DB_PASS="$(aws ssm get-parameter --region "$REGION" --name /${var.project}/prod/db-password --with-decryption --query Parameter.Value --output text)"
    ADMIN_KEY="$(aws ssm get-parameter --region "$REGION" --name /${var.project}/prod/admin-api-key --with-decryption --query Parameter.Value --output text)"
    HOOK_KEY="$(aws ssm get-parameter --region "$REGION" --name /${var.project}/prod/razorpay-webhook-secret --with-decryption --query Parameter.Value --output text)"
    RZP_ID="$(aws ssm get-parameter --region "$REGION" --name /${var.project}/prod/razorpay-key-id --with-decryption --query Parameter.Value --output text)"
    RZP_SEC="$(aws ssm get-parameter --region "$REGION" --name /${var.project}/prod/razorpay-key-secret --with-decryption --query Parameter.Value --output text)"

    aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$REGISTRY" || true
    if docker pull "$IMAGE"; then
      docker rm -f nf-booking-app || true
      docker run -d \
        --name nf-booking-app \
        --restart unless-stopped \
        -p 3000:3000 \
        -v /opt/rds-global-bundle.pem:/certs/rds-global-bundle.pem:ro \
        -e NODE_ENV=production \
        -e PORT=3000 \
        -e FORCE_HTTPS_CSP=true \
        -e AGENCY_SITE_URL="https://${var.agency_subdomain}" \
        -e CORS_ORIGINS="https://${var.agency_subdomain},https://${var.booking_subdomain}" \
        -e DATABASE_URL="postgresql://${var.db_username}:$DB_PASS@$RDS_HOST:5432/${var.db_name}" \
        -e DB_SSL=true \
        -e DB_SSL_CA_PATH=/certs/rds-global-bundle.pem \
        -e ADMIN_API_KEY="$ADMIN_KEY" \
        -e PAYMENT_MODE=razorpay \
        -e RAZORPAY_WEBHOOK_SECRET="$HOOK_KEY" \
        -e RAZORPAY_KEY_ID="$RZP_ID" \
        -e RAZORPAY_KEY_SECRET="$RZP_SEC" \
        "$IMAGE"
    else
      echo "ECR image not pushed yet — run GitHub Actions deploy-booking.yml"
    fi
  EOF
  )
}

# --- 6. Auto Scaling Group (Private app subnets, self-healing) ---
resource "aws_autoscaling_group" "booking" {
  name                      = "nf-asg-booking"
  min_size                  = 1
  desired_capacity          = 1
  max_size                  = 2
  vpc_zone_identifier       = aws_subnet.private_app[*].id
  target_group_arns         = [aws_lb_target_group.booking.arn]
  health_check_type         = "ELB"
  health_check_grace_period = 300

  launch_template {
    id      = aws_launch_template.booking.id
    version = "$Latest"
  }

  tag {
    key                 = "Name"
    value               = "nf-ec2-booking"
    propagate_at_launch = true
  }

  depends_on = [
    aws_nat_gateway.main,
    aws_db_instance.booking,
    aws_ssm_parameter.secrets,
  ]
}