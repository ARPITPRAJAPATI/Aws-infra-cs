# Kaveri Foundry — Cloud-Native Service Agency Platform

Infrastructure-first AWS platform split into two independent applications:

1. **`agency-website/`** — Static showcase site (React + Vite). Designed for private Amazon S3 + CloudFront (OAC) + Route 53 + ACM (`us-east-1`).
2. **`booking-engine/`** — Client booking and payment platform (React + Vite frontend served by a single Node.js/Express backend with PostgreSQL and Razorpay Test Mode). Designed for Docker on Amazon ECR + EC2 (ASG) + ALB + RDS PostgreSQL inside a Multi-AZ Custom VPC (`ap-south-1`).

## Phase 1 — Local Development

### Prerequisites
- Node.js 22+
- Docker Desktop (for local PostgreSQL 16 and container build test)

### 1. Run the Booking Engine with Docker Compose

```powershell
cd booking-engine
Copy-Item .env.example .env
docker compose up --build
```

- Booking Engine UI + API: `http://localhost:3000`
- Liveness check: `http://localhost:3000/health`
- Readiness (DB) check: `http://localhost:3000/health/db`
- Admin panel: `http://localhost:3000/admin` (default local key in `.env.example`)

### 2. Run the Static Agency Website

```powershell
cd agency-website
Copy-Item .env.example .env
npm install
npm run dev
```

- Agency Website: `http://localhost:5173`
- Clicking **Book Now** redirects to `VITE_BOOKING_URL` (`http://localhost:3000`).

### 3. Run End-to-End Local Verification

With the booking engine running on `http://localhost:3000`:

```powershell
cd booking-engine/backend
npm run verify
```

Verifies liveness, DB readiness, service catalog, server-side booking pricing, payment order creation, invalid webhook signature rejection (`400`), valid signed webhook confirmation (`CONFIRMED`), duplicate webhook replay idempotency, and admin API key enforcement.

### 4. Clean Up Local DB Container

```powershell
cd booking-engine
docker compose down -v
```
