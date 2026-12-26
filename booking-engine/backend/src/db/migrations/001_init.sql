-- Kaveri Foundry Booking Engine — Initial Schema
-- Designed for idempotent execution on fresh local PostgreSQL 16 or Amazon RDS.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Service Catalog (Pricing source of truth — server always reads from here)
CREATE TABLE IF NOT EXISTS services (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug            TEXT NOT NULL UNIQUE,
    code            TEXT NOT NULL UNIQUE,
    name            TEXT NOT NULL,
    category        TEXT NOT NULL CHECK (category IN ('architecture', 'reliability', 'automation', 'advisory')),
    summary         TEXT NOT NULL,
    deliverables    JSONB NOT NULL DEFAULT '[]'::jsonb,
    duration_label  TEXT NOT NULL,
    tier_label      TEXT NOT NULL,
    price_paise     INTEGER NOT NULL CHECK (price_paise > 0),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Clients
CREATE TABLE IF NOT EXISTS clients (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name       TEXT NOT NULL,
    email           TEXT NOT NULL UNIQUE,
    company         TEXT NOT NULL,
    phone           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Bookings
CREATE TABLE IF NOT EXISTS bookings (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_ref           TEXT NOT NULL UNIQUE,
    client_id             UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    service_id            UUID NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
    project_summary       TEXT NOT NULL,
    target_environment    TEXT NOT NULL DEFAULT 'aws' CHECK (target_environment IN ('aws', 'hybrid', 'on_prem', 'undecided')),
    preferred_start_date  DATE NOT NULL,
    currency              CHAR(3) NOT NULL DEFAULT 'INR',
    amount_paise          INTEGER NOT NULL CHECK (amount_paise > 0),
    status                TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED')),
    confirmed_at          TIMESTAMPTZ,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_client_id ON bookings(client_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_created_at ON bookings(created_at DESC);

-- 4. Payments
CREATE TABLE IF NOT EXISTS payments (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id            UUID NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
    provider              TEXT NOT NULL CHECK (provider IN ('razorpay', 'mock_razorpay')),
    razorpay_order_id     TEXT NOT NULL UNIQUE,
    razorpay_payment_id   TEXT UNIQUE,
    amount_paise          INTEGER NOT NULL CHECK (amount_paise > 0),
    currency              CHAR(3) NOT NULL DEFAULT 'INR',
    status                TEXT NOT NULL DEFAULT 'CREATED' CHECK (status IN ('CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED')),
    signature_verified    BOOLEAN NOT NULL DEFAULT FALSE,
    failure_reason        TEXT,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_booking_id ON payments(booking_id);

-- 5. Webhook Event Ledger (Idempotency guard against duplicate deliveries)
CREATE TABLE IF NOT EXISTS webhook_events (
    event_id              TEXT PRIMARY KEY,
    event_type            TEXT NOT NULL,
    razorpay_order_id     TEXT,
    razorpay_payment_id   TEXT,
    payload               JSONB NOT NULL,
    received_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Track applied SQL migrations
CREATE TABLE IF NOT EXISTS schema_migrations (
    version               TEXT PRIMARY KEY,
    applied_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
