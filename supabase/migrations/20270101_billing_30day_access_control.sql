-- Findine 30-Day Usage Billing & Server-Side Admin Access Control System
-- Pricing Model: ₹0/month + ₹1 per eligible billable order over 30-day cycles (no ₹200 cap)
-- Backward-compatible, idempotent DDL (UTC storage everywhere; UI converts to IST)

-- 1. Restaurant 30-Day Subscriptions
CREATE TABLE IF NOT EXISTS restaurant_subscriptions (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL,
  tenant_code TEXT NOT NULL UNIQUE,
  pricing_model TEXT NOT NULL DEFAULT 'per_order_30d',
  price_per_order NUMERIC(10,2) NOT NULL DEFAULT 1.00,
  billing_cycle_days INTEGER NOT NULL DEFAULT 30 CHECK (billing_cycle_days >= 1),
  cycle_number INTEGER NOT NULL DEFAULT 1,
  cycle_start_at TIMESTAMPTZ NOT NULL,
  cycle_end_at TIMESTAMPTZ NOT NULL,
  subscription_status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (subscription_status IN ('ACTIVE', 'PAYMENT_DUE', 'SUSPENDED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_restaurant_subscriptions_status_end
  ON restaurant_subscriptions (subscription_status, cycle_end_at);

-- 2. Immutable 30-Day Cycle Billing Invoices
CREATE TABLE IF NOT EXISTS billing_invoices (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL,
  tenant_code TEXT NOT NULL,
  billing_cycle_id TEXT NOT NULL,
  cycle_start_at TIMESTAMPTZ NOT NULL,
  cycle_end_at TIMESTAMPTZ NOT NULL,
  invoice_number TEXT NOT NULL UNIQUE,
  total_billable_orders INTEGER NOT NULL DEFAULT 0 CHECK (total_billable_orders >= 0),
  price_per_order NUMERIC(10,2) NOT NULL DEFAULT 1.00,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  taxes NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'payment_pending', 'partially_paid', 'paid', 'failed', 'waived')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  due_at TIMESTAMPTZ NOT NULL,
  paid_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_billing_invoices_cycle
  ON billing_invoices (tenant_code, billing_cycle_id);
CREATE INDEX IF NOT EXISTS idx_billing_invoices_status
  ON billing_invoices (payment_status, due_at DESC);

-- 3. Authoritative Restaurant Access Control State
CREATE TABLE IF NOT EXISTS restaurant_access_control (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL,
  tenant_code TEXT NOT NULL UNIQUE,
  access_status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (access_status IN ('ACTIVE', 'PAYMENT_DUE', 'ADMIN_BLOCKED', 'TEMPORARY_ACCESS', 'SUSPENDED')),
  manual_block_active BOOLEAN NOT NULL DEFAULT FALSE,
  suspended_active BOOLEAN NOT NULL DEFAULT FALSE,
  scheduled_block_at TIMESTAMPTZ,
  access_start_at TIMESTAMPTZ,
  access_expires_at TIMESTAMPTZ,
  access_reason TEXT,
  admin_note TEXT,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_restaurant_access_status_exp
  ON restaurant_access_control (access_status, access_expires_at);

-- 4. Immutable Order-Level ₹1 Billing Charges (Duplicate Billing Prevention)
CREATE TABLE IF NOT EXISTS billing_order_charges (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL,
  tenant_code TEXT NOT NULL,
  billing_cycle_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  order_number TEXT,
  amount NUMERIC(10,2) NOT NULL DEFAULT 1.00,
  idempotency_key TEXT NOT NULL UNIQUE,
  charged_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_billing_order_charges_cycle
  ON billing_order_charges (tenant_code, billing_cycle_id);

-- 5. Verified SaaS Subscription Payment Transactions
CREATE TABLE IF NOT EXISTS billing_transactions (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL,
  tenant_code TEXT NOT NULL,
  invoice_id TEXT NOT NULL REFERENCES billing_invoices(id) ON DELETE CASCADE,
  gateway_provider TEXT NOT NULL DEFAULT 'youpi_pg',
  gateway_order_id TEXT,
  gateway_transaction_id TEXT UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  payment_status TEXT NOT NULL DEFAULT 'INITIATED'
    CHECK (payment_status IN ('INITIATED', 'PENDING', 'SUCCESS', 'FAILED', 'REFUNDED')),
  payment_method TEXT DEFAULT 'upi',
  upi_uri TEXT,
  utr TEXT,
  webhook_event_id TEXT UNIQUE,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_billing_tx_tenant_created
  ON billing_transactions (tenant_code, created_at DESC);

-- 6. Immutable Admin Access & Billing Override Audit Log
CREATE TABLE IF NOT EXISTS admin_access_audit_log (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL,
  tenant_code TEXT NOT NULL,
  admin_id TEXT NOT NULL,
  admin_email TEXT,
  action TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  reason TEXT,
  notes TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_access_audit_tenant
  ON admin_access_audit_log (tenant_code, created_at DESC);

-- Enable RLS across all new billing/access tables (service role bypasses cleanly)
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'restaurant_subscriptions',
    'billing_invoices',
    'restaurant_access_control',
    'billing_order_charges',
    'billing_transactions',
    'admin_access_audit_log'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    END IF;
  END LOOP;
END $$;
