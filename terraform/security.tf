# --- 1. ALB Security Group (Public entry: 80 + 443 only) ---
resource "aws_security_group" "alb" {
  name        = "nf-sg-alb"
  description = "Allow public HTTP/HTTPS inbound to ALB"
  vpc_id      = aws_vpc.main.id

  ingress {
    description = "HTTP (redirects to HTTPS)"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "Forward traffic only to EC2 app port inside VPC"
    from_port   = 3000
    to_port     = 3000
    protocol    = "tcp"
    cidr_blocks = [var.vpc_cidr]
  }

  tags = { Name = "nf-sg-alb" }
}

# --- 2. EC2 Security Group (ONLY from ALB SG — NO SSH/22!) ---
resource "aws_security_group" "ec2" {
  name        = "nf-sg-ec2"
  description = "Allow port 3000 only from nf-sg-alb"
  vpc_id      = aws_vpc.main.id

  ingress {
    description     = "App traffic from ALB only"
    from_port       = 3000
    to_port         = 3000
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
  }

  egress {
    description = "Outbound via NAT GW (ECR, SSM, Razorpay) & RDS"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "nf-sg-ec2" }
}

# --- 3. RDS Security Group (ONLY from EC2 SG — zero outbound!) ---
resource "aws_security_group" "rds" {
  name        = "nf-sg-rds"
  description = "Allow PostgreSQL 5432 only from nf-sg-ec2"
  vpc_id      = aws_vpc.main.id

  ingress {
    description     = "PostgreSQL from EC2 only"
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.ec2.id]
  }

  tags = { Name = "nf-sg-rds" }
}