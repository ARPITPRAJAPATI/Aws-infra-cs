# Navya Foundry — Cloud-Native Service Agency Platform

Infrastructure-first AWS platform split into two independent applications, built first manually in the AWS Console and then recreated declaratively in **Terraform (`ap-south-1` Mumbai)**.

## Live Architecture

| Tier | Live URL | Stack |
| :--- | :--- | :--- |
| **Static Agency Site** | `https://navya-foundry.ashu-works.tech` | React + Vite → Private **S3** + **CloudFront (OAC, `PriceClass_200`)** + **ACM (`us-east-1`)** + **Route 53 Alias** |
| **Booking Engine** | `https://book.ashu-works.tech` | **Route 53 Alias → ACM TLS 1.3 (`ap-south-1`) → ALB (`80 → 301 → 443`) → Private EC2 ASG (Docker) → Private RDS PostgreSQL 16 (TLS)** |
| **Admin Console** | `https://book.ashu-works.tech/admin` | Protected via timing-safe `x-admin-api-key` from **SSM Parameter Store** |
| **CI/CD (Booking)** | `.github/workflows/deploy-booking.yml` | Keyless **GitHub OIDC → Amazon ECR → SSM Run Command** (`set -eu` POSIX `sh`) |
| **Monitoring & FinOps** | `terraform/monitoring.tf` | **CloudWatch Alarm** (`UnHealthyHostCount >= 1`) → **SNS Email** + **$10 Monthly AWS Budget** (`include_credit = false`) |

```text
Internet
  ├── navya-foundry.ashu-works.tech ──► CloudFront (OAC, TLS 1.2+) ──► Private S3 Bucket (ap-south-1)
  └── book.ashu-works.tech ───────────► ALB (Public Subnets, TLS 1.3)
                                            │  nf-sg-alb (egress 3000/tcp inside VPC only)
                                            ▼
                                     EC2 ASG · Docker :3000 (Private App Subnets, no SSH, IMDSv2)
                                            │  nf-sg-ec2 (inbound 3000 from nf-sg-alb only)
                                            ├──► RDS PostgreSQL 16 (Private DB Subnets, TLS, nf-sg-rds zero egress)
                                            └──► NAT GW (outbound only: ECR pull, SSM, Razorpay API)
```

## Key Engineering Decisions

- **Blast-radius separation:** Heavy marketing media lives on private S3 + CloudFront (OAC, SigV4), offloading read-only traffic from `t3.micro` compute and isolating the booking API.
- **Zero-trust network layering:** Custom VPC `10.0.0.0/16` across `ap-south-1a` and `ap-south-1b` with 6 subnets (`Public`, `Private-App`, `Private-DB`), `map_public_ip_on_launch = false` on all subnets, chained SG-to-SG rules, zero SSH key pairs, and zero public IPs on EC2/RDS.
- **Hardened payment integrity:** `POST /api/payments/webhook` mounts `express.raw()` before `express.json()`, verifies HMAC SHA256 using `crypto.timingSafeEqual`, validates amount equality against DB-stored `price_paise`, and deduplicates replays via an atomic `webhook_events` transaction.
- **Decoupled health probes:** ALB checks `GET /health` (lightweight liveness — no DB hit) while `GET /health/db` verifies PostgreSQL readiness, avoiding cascading ASG terminations on transient DB blips.
- **Keyless CI/CD & secret hygiene:** GitHub Actions authenticates using GitHub's **immutable OIDC subject claim** (`repo:<owner>@<id>/<repo>@<id>:ref:refs/heads/main`). All 5 runtime secrets live in **SSM Parameter Store (`SecureString`, Standard tier)** and are pulled at boot/deploy into RAM.
- **FinOps awareness:**
  - Single-AZ NAT Gateway (`~$0.045/hr`) chosen over 6 VPC Interface Endpoints across 2 AZs (`~$0.12/hr`).
  - `cpu_credits = "standard"` prevents unexpected T3 unlimited burst charges.
  - ECR lifecycle policy deletes untagged images after 1 day and retains only the last 5 images.
  - `$10/month` AWS Budget tracks **gross spend before Free Tier credits** (`include_credit = false`).

## Repository Structure

```text
aws-infra-cs/
├── agency-website/                 # Part 1: Static agency showcase (React + Vite)
├── booking-engine/                 # Part 2: Unified Express API + React dist/ + Dockerfile
│   ├── frontend/                   # BookingFlow (/), BookingStatus (/bookings/:id), AdminPanel (/admin)
│   ├── backend/                    # Express, PostgreSQL migrations, Razorpay SDK, HMAC webhook, E2E script
│   ├── Dockerfile                  # Multi-stage node:22-alpine (non-root appuser, HEALTHCHECK)
│   └── docker-compose.yml          # Local PostgreSQL 16 + booking-engine
├── terraform/                      # Declarative AWS infrastructure (ap-south-1 + us-east-1 alias)
│   ├── providers.tf, variables.tf, outputs.tf
│   ├── vpc.tf, security.tf         # VPC 10.0.0.0/16, 6 subnets, IGW, NAT GW, 3 RTs, chained SGs
│   ├── dns_ssl.tf, cloudfront.tf   # Route 53 zone reuse, dual-region ACM, CloudFront OAC + S3 policy
│   ├── rds.tf, alb_asg.tf          # Encrypted RDS PG 16, ALB TLS 1.3, Ubuntu 24.04 Launch Template + ASG
│   ├── iam_ecr_ssm.tf              # ECR lifecycle, EC2 role, immutable GitHub OIDC role, 5 SSM secrets
│   └── monitoring.tf               # CloudWatch alarm, SNS email alerts, $10 AWS Budget
├── .github/workflows/
│   └── deploy-booking.yml          # OIDC -> ECR -> SSM Run Command rolling deploy
└── docs/
    ├── project-steps.md            # Complete manual-to-Terraform build log & bug fixes
    └── step-by-step-progress.md    # Phased progress tracker & interview notes
```

## Terraform Workflow (`ap-south-1`)

> Keep `terraform/terraform.tfvars`, `*.tfstate`, and `.env` strictly local (gitignored).

```powershell
cd terraform
terraform init
terraform plan
terraform apply
terraform output
```

After `terraform apply` (and following any `terraform destroy → apply`, since `force_delete = true` clears ECR images):
1. Verify `terraform output -raw rds_endpoint` matches GitHub repo variable **`RDS_ENDPOINT`**.
2. Trigger **GitHub Actions → `Deploy Booking Engine (ECR + SSM)` → Run workflow** to push the Docker image and start `nf-booking-app` on the ASG instance.

### Teardown (Cost Control)

```powershell
cd terraform
terraform destroy
```

The existing S3 static bucket (`navya-foundry-static-arpit01`) and Route 53 Hosted Zone (`Z00402132NOOQ7TQIJKV6`) are referenced as `data` sources, so `destroy` removes paid compute/network/RDS/CloudFront resources while leaving static files and DNS zone intact.

## Local Development

### 1. Booking Engine + PostgreSQL 16 (Docker Compose)

```powershell
cd booking-engine
Copy-Item .env.example .env
docker compose up --build
```

- App + API: `http://localhost:3000`
- Liveness / Readiness: `http://localhost:3000/health` · `http://localhost:3000/health/db`
- Admin Console: `http://localhost:3000/admin` (local key: `nf-local-admin-key`)
- Run E2E checks: `cd booking-engine/backend && npm run verify`
- Clean up local DB: `cd booking-engine && docker compose down -v`

### 2. Static Agency Website

```powershell
cd agency-website
Copy-Item .env.example .env
npm install
npm run dev
```

- Dev URL: `http://localhost:5173` (links to `VITE_BOOKING_URL`).

## Documentation

- [docs/project-steps.md](docs/project-steps.md) — End-to-end architecture build steps, Terraform summary, and diagnosed production bugs.
- [docs/step-by-step-progress.md](docs/step-by-step-progress.md) — Phased execution tracker and interview quick notes.

## Author

- **Arpit Kumar Prajapati** — [@ARPITPRAJAPATI](https://github.com/ARPITPRAJAPATI)
