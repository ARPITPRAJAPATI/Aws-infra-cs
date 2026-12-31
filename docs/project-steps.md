# Navya Foundry — Complete Project Steps (`Start → Live Terraform Production`)

Complete, accurate record of every step built, debugged, migrated to Terraform, and verified for **Navya Foundry** (`ARPITPRAJAPATI/Aws-infra-cs`).

> **Security note:** Zero passwords, API keys, access keys, or personal contact details are stored here.

---

## Current Live Architecture (`ap-south-1` Mumbai — Terraform Managed)

53 resources managed declaratively in `terraform/` (local `terraform.tfstate`, gitignored).

| Tier | URL / Identifier | Stack |
| :--- | :--- | :--- |
| **Static Agency Site** | `https://navya-foundry.ashu-works.tech` | React + Vite → Private **S3** (`navya-foundry-static-arpit01`, `data` source) + **CloudFront OAC** (`PriceClass_200`, `TLSv1.2_2021`, SPA 403/404 fallback) + **ACM (`us-east-1` alias)** + **Route 53 Alias** |
| **Dynamic Booking Engine** | `https://book.ashu-works.tech` | **Route 53 Alias → ACM TLS 1.3 (`ap-south-1`) → ALB (`80 → 301 → 443`) → Private EC2 ASG (Ubuntu 24.04, Docker) → Private RDS PostgreSQL 16 (encrypted `gp3`, TLS)** |
| **Admin Console** | `https://book.ashu-works.tech/admin` | Protected by timing-safe `x-admin-api-key` from **SSM Parameter Store** |
| **CI/CD (Booking)** | `.github/workflows/deploy-booking.yml` | Keyless **GitHub immutable OIDC → Amazon ECR → SSM Run Command** (`ap-south-1` fallback) |
| **Monitoring & FinOps** | `terraform/monitoring.tf` | **CloudWatch Alarm** (`UnHealthyHostCount >= 1`, 60s) → **SNS (`nf-alerts`)** + **`$10/mo` AWS Budget** (`include_credit = false`, 80% threshold) |

> **Evolution note:** Phases 3–5 were first built **manually** in `us-east-1` (with AWS Amplify Hosting temporarily serving the static site while CloudFront cleared new-account verification). In **Phase 6**, the entire stack was recreated cleanly in **`ap-south-1` (Mumbai)** with **Terraform**, including **S3 + CloudFront OAC**.

---

## Step 1 — Plan & Repository Setup
1. Chose **Infrastructure-First, 2-Part Decoupled Architecture**:
   - **Part 1 (`agency-website/`):** Static showcase site (media-heavy, zero DB load).
   - **Part 2 (`booking-engine/`):** Unified React + Express + PostgreSQL Docker container (`dist/` + `/api/*`).
2. Created GitHub monorepo: `https://github.com/ARPITPRAJAPATI/Aws-infra-cs.git` (`main`).
3. Rebranded platform cleanly to **Navya Foundry** (`NF-01`..`NF-05`, `NF-2026-XXXXXX`, commit `db88b7a`).
4. Added strict `.gitignore` blocking `.env`, `node_modules/`, `dist/`, `*.pem`, `*.tfvars`, `*.tfstate`.

---

## Step 2 — Local Development & Containerization (Phase 1)
1. **PostgreSQL 16 Schema (idempotent boot migrations):**
   - `001_init.sql`: `services`, `clients`, `bookings`, `payments`, `webhook_events`, `schema_migrations`.
   - `002_seed_services.sql`: seeds `NF-01`..`NF-05` with integer `price_paise`.
2. **Express Backend (`booking-engine/backend/`):**
   - Decoupled probes: `GET /health` (liveness — no DB hit) and `GET /health/db` (readiness — `SELECT 1`).
   - APIs: `GET /api/config`, `GET /api/services`, `GET /api/pricing`, `POST /api/bookings` (server-side DB pricing), `GET /api/bookings/:id`, `POST /api/payments/create-order` (idempotent order reuse), `POST /api/payments/webhook` (`express.raw()` before `express.json()`, timing-safe HMAC SHA256, amount equality check, `webhook_events` replay ledger), `GET /api/admin/bookings` (timing-safe `x-admin-api-key`).
   - Security & ops: Helmet CSP (`FORCE_HTTPS_CSP`) + HSTS, strict `CORS_ORIGINS`, `express-rate-limit`, `zod` validation, parameterized SQL, structured JSON stdout logs, graceful `SIGTERM`/`SIGINT` shutdown, RDS SSL bundle support.
3. **Frontends (`agency-website/` & `booking-engine/frontend/`):**
   - Editorial warm-monochrome React + Vite UI, interactive Architecture Blueprint, `BookingFlow`, `BookingStatus`, and `AdminPanel`.
4. **Multi-Stage Docker Image (`booking-engine/Dockerfile`):**
   - `node:22-alpine` non-root `appuser`, built-in `HEALTHCHECK` on `/health`.
5. **Verified locally** via `docker compose up --build` and `backend/scripts/verify-e2e.mjs`.

---

## Step 3 — Manual Prototype (`us-east-1` + Amplify Bridge)
1. Created private S3 bucket `navya-foundry-static-arpit01` (`ap-south-1`, Block Public Access ON, Versioning ON).
2. Raw CloudFront initially hit new-account verification hold → filed free Support case and temporarily hosted `agency-website/` on **AWS Amplify Hosting** (`ap-south-1`).
3. Claimed free student domain **`ashu-works.tech`** via GitHub Student Developer Pack on **Name.com** (`₹0.00`, Auto-Renew OFF) and delegated NS to **Route 53 Hosted Zone** `Z00402132NOOQ7TQIJKV6`.
4. Manually built and verified the full dynamic 3-tier stack in `us-east-1`: custom VPC (`10.0.0.0/16`, 6 subnets, IGW, 1 NAT GW, 3 route tables), chained SGs, EC2 IAM role, 5 SSM `SecureString` secrets, ECR, RDS PG 16, ALB + ACM wildcard cert, Ubuntu Launch Template + ASG, GitHub OIDC role, SNS + CloudWatch alarm.
5. Captured full manual verification screenshots and lessons learned before moving to Terraform.

---

## Step 4 — Phase 6: Terraform Recreation (`ap-south-1` Mumbai)

Modular single-root stack in `terraform/` (AWS provider `~> 5.0`, Terraform `>= 1.6.0`, `default_tags` on both primary `ap-south-1` and `us_east_1` alias providers):

1. **`vpc.tf` — Isolated Multi-AZ Network (`10.0.0.0/16`):**
   - `nf-vpc` (`enable_dns_support = true`, `enable_dns_hostnames = true`), `nf-igw`.
   - 6 subnets across `ap-south-1a` & `ap-south-1b` (`map_public_ip_on_launch = false` on all):
     - Public: `10.0.1.0/24`, `10.0.2.0/24` (ALB + NAT GW)
     - Private App: `10.0.11.0/24`, `10.0.12.0/24` (EC2 ASG)
     - Private DB: `10.0.21.0/24`, `10.0.22.0/24` (RDS — local route only)
   - Single-AZ `nf-nat-gw` (`nf-nat-eip`) in `nf-public-a`, 3 route tables (`nf-rt-public`, `nf-rt-private-app`, `nf-rt-private-db`).
2. **`security.tf` — Chained Zero-Trust Security Groups:**
   - `nf-sg-alb`: inbound `80`/`443` from `0.0.0.0/0`; egress **only `3000/tcp` within `10.0.0.0/16`**.
   - `nf-sg-ec2`: inbound `3000/tcp` strictly from `nf-sg-alb` (**no SSH port 22**).
   - `nf-sg-rds`: inbound `5432/tcp` strictly from `nf-sg-ec2` (**zero outbound egress rules**).
3. **`dns_ssl.tf` & `cloudfront.tf` — Dual-Region ACM + S3 CloudFront OAC:**
   - Reuses existing Route 53 Hosted Zone `Z00402132NOOQ7TQIJKV6` via `data` source.
   - Wildcard ACM cert in **`ap-south-1`** for ALB (`book.ashu-works.tech`).
   - ACM cert in **`us-east-1`** (`aws.us_east_1` alias) for CloudFront (`navya-foundry.ashu-works.tech`).
   - CloudFront (`PriceClass_200`, `TLSv1.2_2021`, `CachingOptimized`, SPA `403`/`404 → /index.html`) backed by private S3 bucket `navya-foundry-static-arpit01` (`data` source) with **OAC (`sigv4`, `always`)** and bucket policy pinned via `AWS:SourceArn`.
   - Toggleable via `var.enable_cloudfront`.
4. **`rds.tf` — Private RDS PostgreSQL 16:**
   - `nf-booking-db`, `db.t4g.micro`, `20 GiB gp3`, encrypted at rest, `publicly_accessible = false`, Single-AZ (`multi_az = false` demo toggle), `skip_final_snapshot = true`, `delete_automated_backups = true`.
5. **`alb_asg.tf` — ALB, TLS 1.3 & Self-Healing ASG:**
   - `nf-alb` (`HTTP 80 → 301 → HTTPS 443`, `ELBSecurityPolicy-TLS13-1-2-2021-06`), `nf-tg-booking` (`GET /health`).
   - Ubuntu 24.04 LTS (`noble`) Launch Template: `t3.micro`, **no SSH key**, **IMDSv2 required**, `cpu_credits = "standard"`, encrypted `20 GiB gp3`.
   - User Data installs Docker + AWS CLI v2, downloads RDS `global-bundle.pem`, fetches 5 secrets from SSM into RAM, logs into ECR, pulls `:latest`, starts `nf-booking-app` (or logs a hint if ECR image hasn't been pushed yet).
   - `nf-asg-booking`: `min=1, desired=1, max=2`, `ELB` health checks, `300s` grace period.
6. **`iam_ecr_ssm.tf` — Registry, IAM Roles, Immutable OIDC & Secrets:**
   - `navya-booking-engine` ECR (`scan_on_push = true`, `force_delete = true`, lifecycle: expire untagged > 1 day, keep last 5 images).
   - `nf-ec2-app-role-tf` (`AmazonSSMManagedInstanceCore`, `CloudWatchAgentServerPolicy`, scoped ECR pull + `/navya-foundry/prod/*` SSM read).
   - `nf-github-booking-deploy-role-tf` pinned to immutable GitHub OIDC `sub`: `repo:ARPITPRAJAPATI@93511649/Aws-infra-cs@1512829949:ref:refs/heads/main`.
   - 5 KMS-encrypted SSM `SecureString` secrets (`Standard` tier = `₹0`).
7. **`monitoring.tf` — Alerting & Gross-Cost FinOps Guard:**
   - `nf-alerts` SNS topic + email subscription.
   - `nf-alarm-unhealthy-hosts` (`UnHealthyHostCount >= 1`, `60s`, `Maximum`).
   - `nf-monthly-budget-10usd`: tracks **gross spend before credits** (`include_credit = false`), alerts at `80%`.

---

## Step 5 — Live Verification & Cleanup
- Verified live endpoints (`2026-12-31`):
  - `https://navya-foundry.ashu-works.tech/` → `HTTP 200`
  - `https://book.ashu-works.tech/health` → `HTTP 200` (`status: ok`)
  - `https://book.ashu-works.tech/health/db` → `HTTP 200` (`status: ready`, `database: up`)
- Removed empty untracked stubs and duplicate `terraform/bootstrap/.terraform/` cache (~685.5 MB freed).
- Updated `.github/workflows/deploy-booking.yml` default fallback region from `us-east-1` to `ap-south-1`.

---

## Real Bugs Diagnosed & Fixed (Interview Highlights)
1. **Blank White Screen on HTTP ALB:** Helmet v8 defaulted to `upgrade-insecure-requests`. Fixed via `FORCE_HTTPS_CSP` toggle (`false` on HTTP → `true` on HTTPS).
2. **GitHub OIDC `AccessDenied` (CloudTrail):** Identified GitHub's immutable subject claim format (`@owner_id` / `@repo_id`, default for repos created after July 15, 2026) in CloudTrail `AssumeRoleWithWebIdentity` events and pinned exact IDs in the Trust Policy.
3. **SSM `Syntax error` / `set -o pipefail` on Ubuntu 24.04 (`dash`):** Replaced bash arrays (`RZP_EXTRA=()`) and `set -euo pipefail` with strict POSIX **`set -eu`** (commits `9d89e68`, `8c26e8a`).
4. **50% Slow / Mock Split-Brain on ALB:** Old standalone EC2 stayed registered alongside the ASG instance in `nf-tg-booking`; terminated standalone instance so 100% of traffic hit ASG-managed nodes.
5. **Booking Back-Link & CORS Mismatch:** Passed `AGENCY_SITE_URL` + `CORS_ORIGINS` explicitly in `deploy-booking.yml` (commit `ecc7a11`).
6. **Trailing Whitespace in Subnet Name Tag:** Fixed `nf-public-b` scripted lookup during ALB restore.
7. **Duplicate Route 53 Hosted Zone Avoided:** Reused `Z00402132NOOQ7TQIJKV6` as a `data` source across both Amplify and Terraform.

---

## Post-Apply & Teardown Checklist
- **After `terraform apply` (or `destroy → apply`):**
  1. Confirm `terraform output -raw rds_endpoint` matches GitHub variable `RDS_ENDPOINT`.
  2. Manually trigger `deploy-booking.yml` (`workflow_dispatch`) — `force_delete = true` clears ECR images during `destroy`.
- **When done demoing (save `$100` AWS credits):**
  - Run `terraform destroy` inside `terraform/` (deletes NAT GW, EIP, ALB, ASG/EC2, RDS, ECR, CloudFront while leaving `navya-foundry-static-arpit01` S3 bucket and Route 53 Hosted Zone untouched).
