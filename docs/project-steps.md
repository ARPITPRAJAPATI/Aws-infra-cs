# Navya Foundry — Complete Project Steps (`Start → Live Production`)

Complete, accurate record of every step actually built, debugged, and verified for **Navya Foundry** (`ARPITPRAJAPATI/Aws-infra-cs`).

> **Security note:** Zero passwords, API keys, access keys, or personal contact details are stored here.

---

## Live Architecture Summary

| Tier | URL | Stack |
| :--- | :--- | :--- |
| **Static Agency Site** | `https://navya-foundry.ashu-works.tech` | React + Vite on **AWS Amplify Hosting** (managed CDN + HTTPS + Git auto-deploy, `ap-south-1`) |
| **Dynamic Booking Engine** | `https://book.ashu-works.tech` | **Route 53 → ACM TLS 1.3 → ALB (`HTTP 80 → 301 → HTTPS 443`) → Private EC2 ASG (Docker) → Private RDS PostgreSQL 16 TLS** (`us-east-1`) |
| **Admin Console** | `https://book.ashu-works.tech/admin` | Protected by timing-safe `x-admin-api-key` from SSM Parameter Store |
| **CI/CD (Booking)** | GitHub Actions (`deploy-booking.yml`) | Keyless **GitHub OIDC → ECR → SSM Run Command** |
| **CI/CD (Static)** | AWS Amplify Hosting | Auto-builds `agency-website/` on push to `main` |

---

## Step 1 — Plan & Repository Setup
1. Chose **Infrastructure-First, 2-Part Decoupled Architecture**:
   - **Part 1 (`agency-website/`):** Always-on static marketing & showcase site (media-heavy, zero database load).
   - **Part 2 (`booking-engine/`):** Unified React + Express + PostgreSQL Docker container (`dist/` + `/api/*` served from one container).
2. Created GitHub monorepo: `https://github.com/ARPITPRAJAPATI/Aws-infra-cs.git` (`main`).
3. Rebranded platform cleanly to **Navya Foundry** (`NF-01`..`NF-05`, `NF-2026-XXXXXX`, commit `db88b7a`).
4. Added strict `.gitignore` blocking `.env`, `node_modules/`, `dist/`, `*.pem`, `*.tfstate`.

---

## Step 2 — Local Development & Containerization (Phase 1)
1. **PostgreSQL 16 Schema (idempotent boot migrations):**
   - `booking-engine/backend/src/db/migrations/001_init.sql`: `services`, `clients`, `bookings`, `payments`, `webhook_events`, `schema_migrations`.
   - `002_seed_services.sql`: seeds `NF-01`..`NF-05` with integer `price_paise` (avoids floating-point money bugs).
2. **Express Backend (`booking-engine/backend/`):**
   - Decoupled probes: `GET /health` (liveness — no DB query, prevents cascading ASG kills on DB blips) and `GET /health/db` (readiness — runs `SELECT 1`).
   - APIs: `GET /api/config`, `GET /api/services`, `GET /api/pricing`, `POST /api/bookings` (server-side DB pricing only), `GET /api/bookings/:id`, `POST /api/payments/create-order` (idempotent order reuse), `POST /api/payments/webhook` (`express.raw()` before `express.json()`, constant-time HMAC SHA256 check, amount equality check, `webhook_events` replay deduplication), `GET /api/admin/bookings` (timing-safe `x-admin-api-key`).
   - Security & ops: Helmet CSP (`FORCE_HTTPS_CSP` env flag) + HSTS, strict `CORS_ORIGINS`, `express-rate-limit`, `zod` validation, parameterized SQL, structured JSON logs on `stdout`, graceful `SIGTERM`/`SIGINT` shutdown, `DB_SSL` + RDS CA bundle support.
3. **Both React + Vite Frontends:**
   - `agency-website/`: Hero, Who we are, interactive Architecture Blueprint, Services & Pricing (`NF-01`..`NF-05`), Selected Work, FAQ accordion. Uses `VITE_BOOKING_URL`.
   - `booking-engine/frontend/`: `BookingFlow` (`/`), `BookingStatus` (`/bookings/:id`), `AdminPanel` (`/admin`).
4. **Multi-Stage Docker Image (`booking-engine/Dockerfile`):**
   - Stage 1 builds React `dist/`; Stage 2 installs prod backend deps; Stage 3 runs `node:22-alpine` as non-root `appuser` (`64 MB` compressed in ECR), built-in `HEALTHCHECK` on `/health`.
5. **Local Verification (`docker compose up --build` + `verify-e2e.mjs`):**
   - Verified `/health`, `/health/db`, tampered amount ignored, order reuse, invalid webhook `400`, valid HMAC `CONFIRMED`, duplicate replay ignored, amount mismatch blocked, admin `401`/`403`/`200`.

---

## Step 3 — Static Website Hosting (AWS Amplify)
1. Initially created private S3 bucket `navya-foundry-static-arpit01` (`ap-south-1`, Block Public Access ON, Versioning ON).
2. Raw **CloudFront** hit AWS's new-account verification hold (`"Your account must be verified before you can add new CloudFront resources"`). Submitted free Account & Billing Support case.
3. Pivoted cleanly to **AWS Amplify Hosting** (`ap-south-1`, connected directly to `ARPITPRAJAPATI/Aws-infra-cs`, monorepo root `agency-website/`):
   - Provided managed global CDN, automatic HTTPS, and zero-config Git auto-deploy inside Free Tier.
4. Removed the legacy manual S3/CloudFront workflow (`deploy-static.yml`) so Amplify handles active static deploys cleanly with no unused CI files.
5. Committed `agency-website/.env.production` with `VITE_BOOKING_URL=https://book.ashu-works.tech` (commit `4299a5d`).

---

## Step 4 — Custom VPC & Network Isolation (`us-east-1`)
> **Note:** Built manually in **`us-east-1`** (console default during build). Future Terraform Phase 6 can mirror identically into **`ap-south-1`**.

1. **VPC:** `nf-vpc` (`vpc-045fc8113e11aea7a`), CIDR **`10.0.0.0/16`**, `DNS hostnames` enabled.
2. **6 Subnets across 2 AZs (`MapPublicIpOnLaunch = False` on all):**
   | Subnet | ID | AZ | CIDR | Purpose |
   | :--- | :--- | :--- | :--- | :--- |
   | `nf-public-a` | `subnet-038426aa3d9324c8b` | `us-east-1a` | `10.0.1.0/24` | ALB + NAT GW |
   | `nf-public-b` | `subnet-0cfcd04828e1774f0` | `us-east-1b` | `10.0.2.0/24` | ALB |
   | `nf-private-app-a` | `subnet-052209b68e162b6ac` | `us-east-1a` | `10.0.11.0/24` | EC2 / ASG |
   | `nf-private-app-b` | `subnet-02d61eca6b4cdca78` | `us-east-1b` | `10.0.12.0/24` | EC2 / ASG |
   | `nf-private-db-a` | `subnet-0e7c1377167771d83` | `us-east-1a` | `10.0.21.0/24` | RDS |
   | `nf-private-db-b` | `subnet-0e9e825e628993cee` | `us-east-1b` | `10.0.22.0/24` | RDS |
3. **Internet Gateway:** `nf-igw` (`igw-0f39baa998dbf688c`) attached to `nf-vpc`.
4. **Zonal NAT Gateway:** `nf-nat-gw` (`nat-02df4b620ce029c3f`, EIP `100.25.33.56`) placed in `nf-public-a` (outbound-only access for Docker install, SSM, ECR, and Razorpay API calls).
5. **3 Route Tables:**
   - `nf-rt-public`: `0.0.0.0/0` → `nf-igw` (`nf-public-a`, `nf-public-b`).
   - `nf-rt-private-app` (`rtb-00dc2a369682a0767`): `0.0.0.0/0` → `nf-nat-gw` (`nf-private-app-a`, `nf-private-app-b`).
   - `nf-rt-private-db`: `local` only (`nf-private-db-a`, `nf-private-db-b` — zero internet route).

---

## Step 5 — Security Groups, IAM & SSM Parameter Store
1. **3 Chained Security Groups (SG-to-SG references, zero SSH port 22):**
   | Security Group | ID | Inbound Allow |
   | :--- | :--- | :--- |
   | `nf-sg-alb` | `sg-07f7026e7e7e8811e` | `HTTP 80` + `HTTPS 443` ← `0.0.0.0/0` |
   | `nf-sg-ec2` | `sg-0973db6e3edf5b5dd` | `TCP 3000` ← **`nf-sg-alb`** (`sg-07f7026e7e7e8811e`) |
   | `nf-sg-rds` | `sg-03d950e01b2607387` | `PostgreSQL 5432` ← **`nf-sg-ec2`** (`sg-0973db6e3edf5b5dd`) |
2. **EC2 IAM Role (`nf-ec2-app-role`):**
   - Managed policies: `AmazonSSMManagedInstanceCore` (Session Manager + Run Command), `CloudWatchAgentServerPolicy`.
   - Scoped inline policy (`nf-ec2-ecr-ssm-read`): `ecr:GetAuthorizationToken`, pull actions strictly on `navya-booking-engine`, `ssm:GetParameter`/`GetParameters` strictly on `/navya-foundry/prod/*`.
3. **SSM Parameter Store (`us-east-1`, `Standard`, KMS `SecureString`, `alias/aws/ssm`):**
   - `/navya-foundry/prod/db-password`
   - `/navya-foundry/prod/admin-api-key`
   - `/navya-foundry/prod/razorpay-webhook-secret`
   - `/navya-foundry/prod/razorpay-key-id` (Test Mode)
   - `/navya-foundry/prod/razorpay-key-secret` (Test Mode)

---

## Step 6 — Container Registry, Database, Compute & Load Balancing
1. **Amazon ECR (`navya-booking-engine`, `us-east-1`):**
   - Private repo, tag `latest` + active commit SHA (`ecc7a11`), superseded tags pruned.
2. **RDS PostgreSQL 16.15 (`nf-booking-db`):**
   - `nf-db-subnet-group` (`nf-private-db-a`, `nf-private-db-b`).
   - `db.t4g.micro`, Single-AZ, `20 GiB gp2`, encrypted at rest, `PubliclyAccessible: False`, `nf-sg-rds`, initial DB `agency_booking`, password sourced from SSM.
   - Endpoint: `nf-booking-db.ci3eukqw07c9.us-east-1.rds.amazonaws.com`.
   - Verified TLS connection from Alpine container using AWS `global-bundle.pem` (`rejectUnauthorized: true`).
3. **Target Group (`nf-tg-booking`) & ALB (`nf-alb`):**
   - Target Group: `Instances`, `HTTP : 3000`, health check path `/health`.
   - ALB: `internet-facing`, `nf-public-a` + `nf-public-b`, `nf-sg-alb`, DNS `nf-alb-2071407142.us-east-1.elb.amazonaws.com`.
4. **Launch Template (`nf-lt-booking` v2) & Auto Scaling Group (`nf-asg-booking`):**
   - AMI: Ubuntu 26.04 LTS `x86_64`, `t3.micro`, **no key pair**, **no public IP**, `IMDSv2 only`, `Standard` CPU credits, `nf-ec2-app-role`, `nf-sg-ec2`.
   - User Data installs `docker.io` + AWS CLI v2, downloads RDS `global-bundle.pem`, fetches 5 secrets from SSM into RAM (no `.env` on disk), logs into ECR, pulls `:latest`, starts container with `FORCE_HTTPS_CSP`, `AGENCY_SITE_URL`, `PAYMENT_MODE=razorpay`.
   - ASG: `Min=1, Desired=1, Max=2`, subnets `nf-private-app-a` + `nf-private-app-b`, attached to `nf-tg-booking`, `ELB` health checks, `300s` grace period.
   - Verified active instance: `i-063ee5d5e6d11d20a` (`us-east-1a`, `InService`, `Healthy`, SSM `Online`).

---

## Step 7 — Custom Domain, Route 53 & End-to-End HTTPS
1. Claimed free student domain **`ashu-works.tech`** via GitHub Student Developer Pack on **Name.com** (`₹0.00`, **Auto-Renew OFF** — avoided `₹8,675.29` renewal!).
2. Created **Route 53 Public Hosted Zone** (`Z00402132NOOQ7TQIJKV6`) and delegated Name.com Nameservers to the 4 AWS NS records (`ns-6.awsdns-00.com`, `ns-718.awsdns-25.net`, `ns-1908.awsdns-46.co.uk`, `ns-1229.awsdns-25.org`).
3. Requested **AWS ACM Wildcard Certificate** (`us-east-1`, `ashu-works.tech` + `*.ashu-works.tech`, DNS validated via Route 53 CNAME → **`ISSUED`**).
4. Enabled **`HTTPS : 443`** listener (`ELBSecurityPolicy-TLS13-1-2-2021-06`) on `nf-alb` forwarding to `nf-tg-booking`, and switched **`HTTP : 80`** to **`301` redirect → `HTTPS : 443`**.
5. Added Route 53 **`Alias A` + `AAAA`** records for `book.ashu-works.tech` → `dualstack.nf-alb-2071407142.us-east-1.elb.amazonaws.com.`.
6. Connected **`navya-foundry.ashu-works.tech`** to **AWS Amplify** using **`Manually managed`** (reused existing Route 53 zone — avoided creating a duplicate Hosted Zone!).

---

## Step 8 — Keyless CI/CD (GitHub Actions OIDC → ECR → SSM)
1. Added IAM OIDC Provider (`https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com`).
2. Created `nf-github-booking-deploy-role` with inline policy `nf-booking-cicd-policy` (`ecr` push on `navya-booking-engine`, `ec2:DescribeInstances`, `ssm:SendCommand`, `ssm:GetCommandInvocation`).
3. Pinned Trust Policy to GitHub's immutable `sub` claim: `repo:ARPITPRAJAPATI@93511649/Aws-infra-cs@1512829949:ref:refs/heads/main`.
4. Added GitHub Repository Variables (`AWS_BOOKING_ROLE_ARN`, `RDS_ENDPOINT`).
5. `.github/workflows/deploy-booking.yml` builds Docker image, pushes `:<sha>` + `:latest` to ECR, finds running instances tagged `aws:autoscaling:groupName=nf-asg-booking`, runs POSIX `sh` deploy script via SSM Run Command (fetches secrets on EC2, restarts container, checks `/health`, prunes old images).

---

## Step 9 — Monitoring, Alerting & Production Verification
1. Created **SNS** topic `nf-alerts` (`Standard`, email subscription confirmed).
2. Created **CloudWatch Alarm** `nf-alarm-unhealthy-hosts` (`AWS/ApplicationELB` `UnHealthyHostCount >= 1`, `Maximum`, `1 min` period → `nf-alerts`, state `OK`).
3. Verified end-to-end live state:
   - `https://navya-foundry.ashu-works.tech/` → `HTTP 200` (`0.28s`), JS links to `https://book.ashu-works.tech`.
   - `http://book.ashu-works.tech/` → `301` → `https://book.ashu-works.tech:443/`.
   - `https://book.ashu-works.tech/` → `HTTP 200`, HSTS + CSP `upgrade-insecure-requests`.
   - `/health` → `200 ok`; `/health/db` → `200 ready / database: up`; `/api/services` → 5 seeded services; `/api/config` → `razorpay` + `https://navya-foundry.ashu-works.tech`; CORS header matches; `/api/admin/bookings` (no key) → `401`; `/api/payments/webhook` (bad sig) → `400`.
   - Latest `deploy-booking.yml` (`ecc7a11`) → `success`.

---

## Real Bugs Diagnosed & Fixed (Interview Highlights)
1. **Blank White Screen on HTTP ALB:** Helmet v8 defaulted to `upgrade-insecure-requests`, forcing browsers on non-localhost HTTP ALB to fetch assets over closed port `443`. Fixed via `FORCE_HTTPS_CSP` env toggle (`false` on HTTP → `true` on HTTPS).
2. **GitHub OIDC `AccessDenied` (via CloudTrail):** Found GitHub's immutable subject claim format (`@owner_id` / `@repo_id`) in CloudTrail `AssumeRoleWithWebIdentity` logs; updated Trust Policy to match exact immutable IDs.
3. **SSM `Syntax error: "(" unexpected`:** Ubuntu's `/bin/sh` (`dash`) rejected bash array syntax `RZP_EXTRA=()`. Converted deploy script to POSIX `sh`.
4. **50% Slow / Mock Split-Brain on ALB:** Old standalone EC2 (`i-06992da341bf89022`) remained registered in `nf-tg-booking` beside the new ASG node; terminated standalone instance so 100% traffic hit ASG-managed instances.
5. **Booking Back-Link & CORS:** `deploy-booking.yml` omitted `AGENCY_SITE_URL`, leaving `/api/config` defaulting to `localhost:5173`. Fixed in commit `ecc7a11` with `AGENCY_SITE_URL` + `CORS_ORIGINS`.
6. **Trailing Tabs in Subnet Name Tag:** `nf-public-b` tag had trailing whitespace, caught during ALB restore scripted lookup and fixed with explicit subnet ID.
7. **Duplicate Route 53 Zone Avoided:** Chose `Manually managed` in Amplify instead of `Amplify managed` so existing Hosted Zone `Z00402132NOOQ7TQIJKV6` stayed single source of truth.

---

## Cost & Cleanup Reference
- **Live running bill (no Free Tier, `us-east-1`):** `~$84–$88/mo` (`~₹8,400–₹8,850/mo` with 18% GST; `~₹5.7/hr` for `NAT GW + ALB` plus RDS/EC2/IPv4).
- **Keep-alive cost (after deleting paid booking stack):** Amplify (`₹0`) + Route 53 Hosted Zone (`$0.50/mo ≈ ₹42/mo`).
- **Teardown order:** ASG (`--force-delete`) → ALB → RDS (`skip-final-snapshot`, `delete-automated-backups`) → NAT GW → wait until `deleted` → **Release Elastic IP** → delete temporary IAM CLI keys (`anti`, `arpit-ecr-cli`) & rotate Razorpay Test keys.
