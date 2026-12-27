# Navya Foundry — Step-by-Step Build Log

Running log of everything built, verified, and pending across the **Cloud-Native Service Agency Platform** (`ARPITPRAJAPATI/Aws-infra-cs`).

> **Note:** No passwords, API keys, or personal billing details are stored in this file.

---

## Status Overview

| Phase | Area | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Local Apps + PostgreSQL 16 + Docker | Completed | E2E checks passed; pushed to `main` |
| **Phase 2** | Static AWS (S3 + CloudFront + OAC + OIDC) | Partial | S3 ready; CloudFront pending AWS account verification |
| **Phase 3** | VPC, Subnets, IGW, RTs, SGs, IAM, SSM | Almost Done | Confirm all 3 SSM Parameter Store entries saved |
| **Phase 4** | RDS, ECR, NAT GW, Private EC2 (SSM), ALB | Pending | Paid resources start here — clean up after testing |
| **Phase 5** | ASG, CloudWatch, SNS, CI/CD, Drills | Pending | Failure simulations + screenshots |
| **Phase 6** | Modular Terraform (`ap-south-1`) | Pending | Recreate full stack as IaC |

**Current Running Cost:** `₹0.00` (no NAT Gateway, Elastic IP, ALB, EC2, or RDS created yet).

---

## Phase 1 — Local Application Development (Completed)

1. **Workspace & Git Setup**
   - Repo initialized and pushed to `https://github.com/ARPITPRAJAPATI/Aws-infra-cs.git` (`main`).
   - Initial commit: `bbc652d` (57 files, zero `.env` / `node_modules` / `dist`).
   - Rebranded from Kaveri Foundry to **Navya Foundry** (`db88b7a`): `hello@navyafoundry.in`, service codes `NF-01`..`NF-05`, booking ref `NF-2026-XXXXXX`, container names `nf-booking-app` & `nf-booking-postgres`.
2. **Static Agency Website (`agency-website/`)**
   - React + Vite single-page showcase site with editorial warm-monochrome layout.
   - Sections: Hero (`public/media/studio-architecture.jpg`), Who we are (Availability, Durability, Security), interactive Architecture Blueprint (`Traffic path` / `Security boundaries` / `CI/CD flow`), Services & Pricing (`NF-01`..`NF-05`), Selected Work case studies, Technical FAQ accordion, Contact footer.
   - Every **Book** button redirects to `${VITE_BOOKING_URL}/?service=<slug>`.
   - Production build verified (`dist/` clean, zero leftover old brand references).
3. **Booking Engine Backend (`booking-engine/backend/`)**
   - Node.js + Express (`express@^4.21.2`) + `pg` + `razorpay` + `zod` + `helmet` + `cors` + `express-rate-limit`.
   - Idempotent SQL migrations executed automatically on boot:
     - `001_init.sql`: `services`, `clients`, `bookings`, `payments`, `webhook_events`, `schema_migrations`.
     - `002_seed_services.sql`: seeds `NF-01`..`NF-05` with integer `price_paise`.
   - API routes & engineering patterns:
     - `GET /health` (lightweight liveness probe — no DB query, suppressed from info logs).
     - `GET /health/db` (readiness probe — runs `SELECT 1`).
     - `GET /api/config`, `GET /api/services`, `GET /api/pricing`.
     - `POST /api/bookings` (server-side DB pricing — ignores client-supplied amount; creates `PENDING` booking).
     - `GET /api/bookings/:id` (booking + latest payment status).
     - `POST /api/payments/create-order` (reuses open order idempotently; supports real Razorpay SDK + local `mock` mode).
     - `POST /api/payments/webhook` (`express.raw()` mounted strictly before `express.json()`; constant-time HMAC SHA256 verification; amount equality check; `webhook_events` atomic idempotency).
     - `GET /api/admin/bookings` (timing-safe `x-admin-api-key` auth).
   - Structured JSON logging to `stdout`, graceful `SIGTERM`/`SIGINT` shutdown, `DB_SSL` toggle for RDS.
4. **Booking Engine Frontend (`booking-engine/frontend/`)**
   - React + Vite + `react-router-dom` served directly from Express `dist/`.
   - Pages: `BookingFlow` (`/`), `BookingStatus` (`/bookings/:id` with print view & webhook polling), `AdminPanel` (`/admin`).
5. **Dockerization & E2E Verification**
   - Multi-stage `booking-engine/Dockerfile` (`node:22-alpine`, non-root user `appuser`, `258MB`, built-in `HEALTHCHECK` on `/health`).
   - `docker-compose.yml` running `postgres:16-alpine` (`nf-booking-postgres`) + `nf-booking-app` (`127.0.0.1:3000`).
   - `backend/scripts/verify-e2e.mjs` passed all checks:
     - `GET /health` (`200`), `GET /health/db` (`200`), `GET /` & `GET /admin` (`200`)
     - `GET /api/services` (5 seeded services)
     - Tampered `amountPaise: 100` ignored → `PENDING` at DB price
     - Order creation + idempotent retry reuse
     - Bad webhook signature rejected (`400`), valid HMAC confirms (`CONFIRMED`), duplicate replay ignored (`duplicate_ignored`), underpayment blocked (`amount_mismatch`, stayed `PENDING`)
     - Admin auth enforced (`401` missing, `403` invalid, `200` valid)

---

## Phase 2 — Static Agency Website on AWS (Partial)

- **GitHub Actions OIDC Workflow:** Created `.github/workflows/deploy-static.yml` (keyless OIDC login, `npm run build`, `immutable` cache on `dist/assets/*`, `no-cache` on `index.html`, CloudFront invalidation `/*`). Repo variables not added yet.
- **Runbook:** Created `docs/phase-2-static-aws.md` (with `ARPITPRAJAPATI/Aws-infra-cs` pre-filled in IAM trust policy).
- **Route 53 & Custom Domain:** Deferred for now (no custom domain purchased; Route 53 Hosted Zone `$0.50/mo` is credit-eligible, but domain registration is billed separately). Plan is to launch on default `*.cloudfront.net` once CloudFront unlocks.
- **Amazon S3 Bucket (Done):**
  - Name: `navya-foundry-static-arpit01`
  - Region: **`ap-south-1` (Mumbai)** *(globally unique name, stored regionally)*
  - Settings: **Block all public access ON**, Versioning ON, SSE-S3 encryption, Static Website Hosting **OFF**.
- **Amazon CloudFront (Blocked — Pending AWS Support):**
  - Wizard config reviewed: `navya-foundry`, `Single website configuration`, `Pay-as-you-go ($0/month)`, S3 origin `navya-foundry-static-arpit01.s3.ap-south-1.amazonaws.com`, OAC origin access enabled, Origin Shield OFF, WAF OFF.
  - Hit new-account verification error: `"Your account must be verified before you can add new CloudFront resources."`
  - Free **Account and billing** AWS Support case submitted for account `371544406187`.
  - Findings checked in console:
    - AWS Health Event showed `AWS ACCOUNT CUSTOMER VERIFICATION SUCCESS` in `us-east-1` ~7 hours earlier.
    - **Payment preferences** showed `Manual bill payments` and `Payment methods (0)` (AutoPay was previously turned off). May need to add a payment method if Support asks.
    - Paid Plan upgrade **not** required for CloudFront Pay-as-you-go.

---

## Phase 3 — Networking, Security, IAM & Secrets (Almost Done)

> **Region note:** Console was set to **`us-east-1` (N. Virginia)** when VPC resources were created, so all manual Phase 3–5 dynamic resources stay in **`us-east-1`** to avoid cross-region rework. (`ap-south-1` S3 bucket remains valid for CloudFront. Phase 6 Terraform will deploy cleanly in `ap-south-1`.)

### 1. Custom VPC (`nf-vpc`)
- **VPC ID:** `vpc-045fc8113e11aea7a` (`us-east-1`)
- **CIDR:** `10.0.0.0/16` (`VPC only`, DNS hostnames enabled)

### 2. Subnets (6 Subnets across 2 AZs)
| Name | AZ | CIDR | Tier |
| :--- | :--- | :--- | :--- |
| `nf-public-a` | `us-east-1a` | `10.0.1.0/24` | Public (ALB / NAT GW) |
| `nf-public-b` | `us-east-1b` | `10.0.2.0/24` | Public (ALB) |
| `nf-private-app-a` | `us-east-1a` | `10.0.11.0/24` | Private App (EC2) |
| `nf-private-app-b` | `us-east-1b` | `10.0.12.0/24` | Private App (EC2) |
| `nf-private-db-a` | `us-east-1a` | `10.0.21.0/24` | Private DB (RDS) |
| `nf-private-db-b` | `us-east-1b` | `10.0.22.0/24` | Private DB (RDS) |

### 3. Internet Gateway & Route Tables
- **IGW:** `nf-igw` attached to `nf-vpc`.
- **Route Tables:**
  - `nf-rt-public`: `0.0.0.0/0` → `nf-igw` (associated with `nf-public-a`, `nf-public-b`).
  - `nf-rt-private-app`: local route only for now (NAT Gateway deferred to Phase 4 to avoid idle charges).
  - `nf-rt-private-db`: local route only (never gets internet/NAT route).
- **S3 Gateway Endpoint:** *Skipped for now* — optional cost-saver (`₹0`, avoids NAT per-GB fees on ECR layer pulls). Can add after Phase 4 is working.

### 4. Chained Security Groups (Done — Verified in `vpc-045fc8113e11aea7a`)
| Name | Security Group ID | Inbound Rule | Outbound Rule |
| :--- | :--- | :--- | :--- |
| `nf-sg-alb` | `sg-07f7026e7e7e8811e` | `HTTP 80` ← `0.0.0.0/0` | All traffic (`0.0.0.0/0`) |
| `nf-sg-ec2` | `sg-0973db6e3edf5b5dd` | `TCP 3000` ← `nf-sg-alb` (`sg-07f7026e7e7e8811e`) — *no SSH 22* | All traffic (`0.0.0.0/0`) |
| `nf-sg-rds` | `sg-03d950e01b2607387` | `PostgreSQL 5432` ← `nf-sg-ec2` (`sg-0973db6e3edf5b5dd`) | All traffic (`0.0.0.0/0`) |

> *Console hygiene note:* In the SG list screenshot, the Description fields on `nf-sg-ec2` (`nf-sg-alb`) and `nf-sg-rds` (`nf-sg-ec2`) appear swapped — purely cosmetic if their actual **Inbound Rules** reference the right SG IDs, worth double-checking when launching RDS & EC2.

### 5. IAM Role (Done)
- **Role Name:** `nf-ec2-app-role`
- **Trusted Entity:** `AWS service → EC2`
- **Attached Policies:**
  - `AmazonSSMManagedInstanceCore` *(SSM Session Manager + Run Command, zero SSH)*
  - `CloudWatchAgentServerPolicy` *(RAM, disk & structured JSON logs)*
- *(Scoped ECR pull + SSM Parameter Store read inline policy will be added in Phase 4.)*

### 6. SSM Parameter Store (In Progress — `us-east-1`, `Standard`, `SecureString`, `alias/aws/ssm`)
- `/navya-foundry/prod/db-password` *(screen verified — finish saving value, never commit secret)*
- `/navya-foundry/prod/admin-api-key`
- `/navya-foundry/prod/razorpay-webhook-secret`

---

## Key Concepts Captured (Interview Quick Notes)

| Concept | Takeaway |
| :--- | :--- |
| **S3 Region vs Name** | Bucket **name** is globally unique, but the bucket **lives inside one region** (`ap-south-1`). |
| **Security Group** | Per-resource stateful virtual firewall (`WHO` + `PORT`), default-DENY even **inside the same VPC**. |
| **SG vs Kubernetes** | Security Group ≈ **`NetworkPolicy`** (allow/drop firewall). ALB + Target Group ≈ **`Ingress` + `Service`**. |
| **Outbound vs Route Table** | Outbound `0.0.0.0/0` gives *permission*; Route Table (`IGW` / `NAT`) provides the actual *path*. |
| **Why no RDS IAM Role** | App connects with PostgreSQL username/password (from Parameter Store) + `nf-sg-rds` firewall. IAM role only needed for IAM DB Auth or RDS API calls. |
| **SSM 3-in-1 in this project** | `Session Manager` (zero-SSH terminal) + `Parameter Store` (`SecureString` vault, `₹0`) + `Run Command` (zero-SSH deploys). All outbound HTTPS `443` via `amazon-ssm-agent`. |
| **Parameter Store vs Secrets Manager** | Standard Parameter Store = Free, no built-in rotation. Secrets Manager = `$0.40/secret/mo`, built-in auto-rotation. |
| **NAT GW vs VPC Endpoints** | 6 Interface Endpoints × 2 AZs (`~$0.12/hr`) cost more than 1 single-AZ NAT GW (`~$0.045/hr`). Only S3/DynamoDB **Gateway** Endpoints are free. |

---

## Next Steps

1. Finish saving all 3 **SSM Parameter Store** `SecureString` entries in `us-east-1`.
2. **Phase 4 (Manual in `us-east-1`):**
   - RDS PostgreSQL 16 (`db.t4g.micro`, private DB subnets, `nf-sg-rds`, same DB password as Parameter Store)
   - Amazon ECR repository + push Docker image from local
   - NAT Gateway (1× in `nf-public-a` + route in `nf-rt-private-app`) *(starts hourly billing — delete right after demo!)*
   - Attach scoped ECR + SSM Parameter Store read policy to `nf-ec2-app-role`
   - Launch private EC2 (`t3.micro`, `nf-private-app-a`, no Public IP, `nf-sg-ec2`, `nf-ec2-app-role`) → connect via SSM Session Manager → run container
   - Application Load Balancer (`nf-public-a/b`, `nf-sg-alb`) + Target Group (`:3000`, health check `GET /health`)
3. **Phase 5:** ASG + Launch Template, CloudWatch Agent/Alarms + SNS, GitHub Actions OIDC deploy, 4 failure drills + screenshots, **full manual cleanup** (including releasing unattached Elastic IP!).
4. **Phase 2 Completion:** Once AWS Support clears CloudFront, create distribution (`navya-foundry` + `index.html` default root), set GitHub Variables, run `deploy-static.yml`.
5. **Phase 6:** Recreate full infrastructure cleanly in **`ap-south-1`** using modular Terraform + S3 remote state.
