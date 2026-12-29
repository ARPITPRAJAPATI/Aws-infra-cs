# --- DB Subnet Group (Private DB subnets in 2 AZs — AWS requirement!) ---
resource "aws_db_subnet_group" "main" {
  name       = "nf-db-subnet-group"
  subnet_ids = aws_subnet.private_db[*].id

  tags = { Name = "nf-db-subnet-group" }
}

# --- Private RDS PostgreSQL 16 (Mumbai, encrypted, zero public access) ---
resource "aws_db_instance" "booking" {
  identifier     = "nf-booking-db"
  engine         = "postgres"
  engine_version = "16"
  instance_class = var.db_instance_class

  allocated_storage = 20
  storage_type      = "gp3"
  storage_encrypted = true

  db_name  = var.db_name
  username = var.db_username
  password = var.db_password

  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.rds.id]
  publicly_accessible    = false
  multi_az               = false # Prod HA ke liye true (cost ~2x)

  backup_retention_period    = 1
  auto_minor_version_upgrade = true
  skip_final_snapshot        = true # Safe demo destroy ke liye (Prod mein false!)
  delete_automated_backups   = true
  deletion_protection        = false

  tags = { Name = "nf-booking-db" }
}