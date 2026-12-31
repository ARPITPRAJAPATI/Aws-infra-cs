# Navya Foundry — Step-by-Step Build Log

Running log of everything built, verified, and completed across the **Cloud-Native Service Agency Platform** (`ARPITPRAJAPATI/Aws-infra-cs`).

> **Note:** No passwords, API keys, or personal billing details are stored in this file.

---

## Status Overview

| Phase | Area | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Local Apps + PostgreSQL 16 + Docker | Completed | E2E checks passed; pushed to `main` |
| **Phase 2** | Static Site (S3 + CloudFront OAC + Route 53) | Completed | Private S3 (`ap-south-1`) + CloudFront OAC live on `navya-foundry.ashu-works.tech` (initially bridged via Amplify) |
| **Phase 3** | VPC, Subnets, IGW, RTs, SGs, IAM, SSM | Completed | First built manually (`us-east-1`), then recreated in `ap-south-1` via Terraform |
| **Phase 4** | RDS, ECR, NAT GW, Private EC2 (SSM), ALB | Completed | Private RDS PG 16 (TLS) + Ubuntu 24.04 + ALB TLS 1.3 live on `book.ashu-works.tech` |
| **Phase 5** | ASG, CloudWatch, SNS, CI/CD, Budget | Completed | ASG + OIDC `deploy-booking.yml` + `UnHealthyHostCount` alarm + SNS + `$10` Budget live *(failure drill screenshots optional)* |
| **Phase 6** | Terraform (`ap-south-1` + `us-east-1` alias) | Completed | 53 resources applied cleanly; live endpoints verified `200 OK` |

---

## Phase 1 — Local Application Development (Completed)

1. **Workspace & Git:** Repo initialized (`bbc652d`), rebranded to **Navya Foundry** (`db88b7a`), strict `.gitignore`.
2. **Static Agency Website (`agency-website/`):** React + Vite editorial showcase (`NF-01`..`NF-05`), interactive Architecture Blueprint, `VITE_BOOKING_URL` integration.
3. **Booking Engine Backend (`booking-engine/backend/`):** Express + `pg` + Razorpay SDK + `zod` + Helmet + CORS + rate limit + decoupled `/health` & `/health/db` + raw-body HMAC webhook verification + `webhook_events` replay ledger + timing-safe admin auth + structured JSON logs + graceful shutdown.
4. **Booking Engine Frontend (`booking-engine/frontend/`):** `BookingFlow` (`/`), `BookingStatus` (`/bookings/:id`), `AdminPanel` (`/admin`).
5. **Docker & Verification:** Multi-stage `node:22-alpine` (`appuser`), `docker-compose.yml` (Postgres 16), `verify-e2e.mjs` passed every check.

---

## Phase 2 — Static Agency Website on AWS (Completed)

- Private S3 bucket `navya-foundry-static-arpit01` (`ap-south-1`, Block Public Access ON, Versioning ON).
- Temporary bridge via **AWS Amplify Hosting** while new-account CloudFront verification cleared.
- Final production state in **Terraform (`cloudfront.tf` + `dns_ssl.tf`)**:
  - **CloudFront OAC** (`sigv4`, `always`, `PriceClass_200`, `TLSv1.2_2021`, `CachingOptimized`, SPA `403`/`404 → /index.html`).
  - ACM cert in **`us-east-1`** (`aws.us_east_1` alias) + Route 53 Alias record `navya-foundry.ashu-works.tech` → CloudFront.
  - S3 bucket policy pinned to `AWS:SourceArn` of the CloudFront distribution.
- Live check (`2026-12-31`): `https://navya-foundry.ashu-works.tech/` → **`HTTP 200`**.

---

## Phases 3–5 — Manual AWS Build & CI/CD (Completed)

- Built manually first in `us-east-1` (`vpc-045fc8113e11aea7a`, 6 subnets, IGW, NAT GW, 3 route tables, chained SGs, EC2 IAM role, 5 SSM `SecureString` secrets, ECR, RDS PG 16, ALB + ACM wildcard cert, Launch Template + ASG, SNS + CloudWatch alarm).
- Claimed free student domain **`ashu-works.tech`** via GitHub Student Developer Pack (Name.com, Auto-Renew OFF) and delegated NS to Route 53 zone `Z00402132NOOQ7TQIJKV6`.
- Built keyless GitHub Actions CI/CD (`.github/workflows/deploy-booking.yml`): immutable OIDC → ECR push → SSM Run Command rolling deploy (POSIX `set -eu` fix for Ubuntu 24.04 `dash` in `8c26e8a`).
- Updated `BOOKING_AWS_REGION` default fallback from `'us-east-1'` to `'ap-south-1'`.

---

## Phase 6 — Terraform Recreation in `ap-south-1` (Completed)

- Clean single-root Terraform config in `terraform/` (`providers.tf`, `variables.tf`, `outputs.tf`, `vpc.tf`, `security.tf`, `dns_ssl.tf`, `cloudfront.tf`, `rds.tf`, `alb_asg.tf`, `iam_ecr_ssm.tf`, `monitoring.tf`).
- Key upgrades over manual build:
  - Moved primary stack to **`ap-south-1` (Mumbai)** with `us-east-1` provider alias solely for CloudFront ACM.
  - Tightened `nf-sg-alb` egress to `3000/tcp` inside `10.0.0.0/16` and `nf-sg-rds` to **zero outbound rules**.
  - Enabled **ECR `scan_on_push` + lifecycle cleanup policy** (expire untagged > 1d, keep last 5).
  - Enforced **`IMDSv2`**, **`cpu_credits = "standard"`**, and encrypted `20 GiB gp3` on EC2 and RDS.
  - Added **`$10/mo` AWS Budget** (`include_credit = false` to track gross spend before Free Tier credits).
- Cleaned untracked 0-byte stubs and duplicate `terraform/bootstrap/.terraform/` cache (~685.5 MB freed).
- Live state verified (`2026-12-31`, 53 resources in local `terraform.tfstate`):
  - `https://navya-foundry.ashu-works.tech/` → **`HTTP 200`**
  - `https://book.ashu-works.tech/health` → **`HTTP 200`** (`status: ok`)
  - `https://book.ashu-works.tech/health/db` → **`HTTP 200`** (`database: up`)

---

## Key Concepts Captured (Interview Quick Notes)

| Concept | Takeaway |
| :--- | :--- |
| **OAC vs Legacy OAI** | OAC uses SigV4 signing, supports KMS encryption, and pins bucket access via `AWS:SourceArn`. |
| **Dual-Region ACM** | CloudFront requires certs in `us-east-1`; regional ALB requires certs in `ap-south-1`. |
| **Immutable GitHub OIDC** | Post–July 2026 repos include `@owner_id`/`@repo_id` in `sub` claim to prevent repo-rename impersonation. |
| **Security Group Chaining** | Stateful SG-to-SG rules (`nf-sg-alb → nf-sg-ec2 → nf-sg-rds`), zero SSH port 22, zero outbound on RDS. |
| **NAT GW vs Interface Endpoints** | 6 Interface Endpoints × 2 AZs (`~$0.12/hr`) cost more than 1 single-AZ NAT GW (`~$0.045/hr`). Only S3/DynamoDB Gateway Endpoints are free. |
| **Decoupled Health Probes** | `/health` (liveness) avoids DB calls so transient RDS blips don't trigger cascading ASG terminations; `/health/db` tests readiness. |
| **Gross-Spend Budget Alert** | `include_credit = false` catches runaway usage even while `$100` Free Tier credits are active. |

---

## Optional Follow-Ups & Cost Guard

- **Before leaving idle:** Run `terraform destroy` inside `terraform/` once screenshots/live demos are captured (preserves existing S3 bucket & Route 53 Hosted Zone).
- **Optional interview bonuses:** Add CPU > 70% / ALB 5xx CloudWatch alarms + `docs/incident-reports.md` after running an EC2-termination ASG recovery drill; migrate local `tfstate` to an S3 remote backend.
