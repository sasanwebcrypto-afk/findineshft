-- Findine Enterprise Super Admin Panel — Backward-Compatible Migration
-- Pricing Model: ₹0/month + ₹1 per eligible billable order
-- Safe to run multiple times (idempotent DDL)

-- 1. Extend existing findine_admin_tenants table (non-breaking nullable/defaulted columns)
ALTER TABLE findine_admin_tenants
  ADD COLUMN IF NOT EXISTS state_name TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspended_reason TEXT,
  ADD COLUMN IF NOT EXISTS acquisition_channel TEXT DEFAULT 'organic',
  ADD COLUMN IF NOT EXISTS referral_code TEXT,
  ADD COLUMN IF NOT EXISTS plan_rate_inr NUMERIC(10,2) NOT NULL DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_findine_admin_tenants_status
  ON findine_admin_tenants (account_status);
CREATE INDEX IF NOT EXISTS idx_findine_admin_tenants_city
  ON findine_admin_tenants (city);
CREATE INDEX IF NOT EXISTS idx_findine_admin_tenants_created
  ON findine_admin_tenants (created_at DESC);

-- 2. Admin Users & RBAC
CREATE TABLE IF NOT EXISTS findine_admin_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'read_only_analyst'
    CHECK (role IN (
      'super_admin',
      'platform_admin',
      'finance_manager',
      'support_manager',
      'operations_manager',
      'read_only_analyst'
    )),
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  token_version INTEGER NOT NULL DEFAULT 1,
  last_login_at TIMESTAMPTZ,
  last_login_ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_admin_users_role
  ON findine_admin_users (role);

-- 3. Immutable Audit Logs (append-only; ordinary admins cannot update/delete)
CREATE TABLE IF NOT EXISTS findine_admin_audit_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  admin_email TEXT NOT NULL,
  admin_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_entity TEXT NOT NULL,
  target_id TEXT,
  previous_value JSONB,
  new_value JSONB,
  ip_address TEXT,
  result TEXT NOT NULL DEFAULT 'success' CHECK (result IN ('success', 'failure', 'denied')),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_admin_audit_created
  ON findine_admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_findine_admin_audit_entity
  ON findine_admin_audit_logs (target_entity, target_id);
CREATE INDEX IF NOT EXISTS idx_findine_admin_audit_admin
  ON findine_admin_audit_logs (admin_id);

-- 4. Centralized Platform Settings (singleton row 'default')
CREATE TABLE IF NOT EXISTS findine_admin_platform_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  platform_name TEXT NOT NULL DEFAULT 'Findine',
  brand_tagline TEXT NOT NULL DEFAULT '₹0/month + ₹1 per eligible order',
  support_email TEXT NOT NULL DEFAULT 'findine.cafe@gmail.com',
  support_phone TEXT NOT NULL DEFAULT '7359399121',
  primary_color TEXT NOT NULL DEFAULT '#176B50',
  fee_per_order_inr NUMERIC(10,2) NOT NULL DEFAULT 1.00 CHECK (fee_per_order_inr >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  eligible_order_statuses JSONB NOT NULL DEFAULT '["completed","served"]'::jsonb,
  exclude_cancelled BOOLEAN NOT NULL DEFAULT TRUE,
  exclude_refunded BOOLEAN NOT NULL DEFAULT TRUE,
  exclude_test_orders BOOLEAN NOT NULL DEFAULT TRUE,
  billing_cycle_days INTEGER NOT NULL DEFAULT 30,
  inactivity_days_threshold INTEGER NOT NULL DEFAULT 14,
  churn_days_threshold INTEGER NOT NULL DEFAULT 30,
  session_timeout_hours INTEGER NOT NULL DEFAULT 24,
  max_failed_logins INTEGER NOT NULL DEFAULT 5,
  lockout_minutes INTEGER NOT NULL DEFAULT 15,
  require_2fa_for_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  maintenance_message TEXT DEFAULT 'Scheduled maintenance in progress. Please check back shortly.',
  sms_gateway_provider TEXT NOT NULL DEFAULT 'fast2sms',
  email_sender TEXT NOT NULL DEFAULT 'findine.cafe@gmail.com',
  payment_gateway_default TEXT NOT NULL DEFAULT 'youpi_pg',
  webhooks_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Immutable Billing Adjustments / Settlements / Reversals
CREATE TABLE IF NOT EXISTS findine_admin_billing_adjustments (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  tenant_id TEXT NOT NULL,
  tenant_code TEXT NOT NULL,
  outlet_id TEXT,
  order_id TEXT,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('charge', 'settlement', 'refund', 'reversal', 'adjustment')),
  amount NUMERIC(12,2) NOT NULL,
  reason TEXT NOT NULL,
  reference_no TEXT,
  admin_id TEXT,
  admin_email TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_admin_billing_adj_tenant
  ON findine_admin_billing_adjustments (tenant_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_findine_admin_billing_adj_order
  ON findine_admin_billing_adjustments (order_id) WHERE order_id IS NOT NULL;

-- 6. Restaurant Onboarding & Verification Applications
CREATE TABLE IF NOT EXISTS findine_admin_applications (
  id TEXT PRIMARY KEY,
  restaurant_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  city TEXT DEFAULT '',
  state_name TEXT DEFAULT '',
  business_category TEXT DEFAULT 'Cafe & Bistro',
  gstin TEXT,
  fssai_license TEXT,
  outlets_requested INTEGER NOT NULL DEFAULT 1,
  acquisition_channel TEXT DEFAULT 'organic',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'under_review', 'approved', 'rejected')),
  review_notes TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_admin_apps_status
  ON findine_admin_applications (status, created_at DESC);

-- 7. Enterprise Support Tickets (unified with findine_queries)
CREATE TABLE IF NOT EXISTS findine_admin_support_tickets (
  id TEXT PRIMARY KEY,
  ticket_number TEXT NOT NULL UNIQUE,
  tenant_id TEXT,
  tenant_code TEXT,
  restaurant_name TEXT DEFAULT '',
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT DEFAULT '',
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'waiting_customer', 'resolved', 'closed')),
  assigned_to TEXT,
  internal_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  csat_rating INTEGER CHECK (csat_rating BETWEEN 1 AND 5),
  first_response_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'contact',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_admin_tickets_status
  ON findine_admin_support_tickets (status, priority, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_findine_admin_tickets_tenant
  ON findine_admin_support_tickets (tenant_code);

-- 8. Real Qualifying Feature Usage Events
CREATE TABLE IF NOT EXISTS findine_admin_feature_events (
  id TEXT PRIMARY KEY,
  tenant_code TEXT,
  org_id TEXT,
  outlet_id TEXT,
  feature_key TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'usage',
  status TEXT NOT NULL DEFAULT 'success' CHECK (status IN ('success', 'failure')),
  latency_ms INTEGER,
  error_message TEXT,
  meta JSONB DEFAULT '{}'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_admin_feature_key_created
  ON findine_admin_feature_events (feature_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_findine_admin_feature_tenant
  ON findine_admin_feature_events (tenant_code, created_at DESC);

-- 9. Live SMS Dispatch Logs
CREATE TABLE IF NOT EXISTS findine_admin_sms_logs (
  id TEXT PRIMARY KEY,
  tenant_code TEXT,
  restaurant_name TEXT,
  recipient_role TEXT NOT NULL DEFAULT 'waiter',
  phone_masked TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'fast2sms',
  status TEXT NOT NULL CHECK (status IN ('sent', 'delivered', 'failed', 'email_fallback', 'logged')),
  message_preview TEXT,
  error_message TEXT,
  latency_ms INTEGER,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_admin_sms_created
  ON findine_admin_sms_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_findine_admin_sms_status
  ON findine_admin_sms_logs (status);

-- 10. System Health & Security Events
CREATE TABLE IF NOT EXISTS findine_admin_system_events (
  id TEXT PRIMARY KEY,
  service TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'low' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  event_type TEXT NOT NULL,
  message TEXT NOT NULL,
  latency_ms INTEGER,
  status_code INTEGER,
  ip_address TEXT,
  meta JSONB DEFAULT '{}'::jsonb,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_admin_sys_events_created
  ON findine_admin_system_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_findine_admin_sys_events_severity
  ON findine_admin_system_events (severity, resolved);

-- 11. Marketing Campaigns & Acquisition Tracking
CREATE TABLE IF NOT EXISTS findine_admin_campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  channel TEXT NOT NULL,
  city TEXT DEFAULT 'All India',
  referral_code TEXT,
  spend_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  visitors INTEGER NOT NULL DEFAULT 0,
  demos INTEGER NOT NULL DEFAULT 0,
  signups INTEGER NOT NULL DEFAULT 0,
  activated INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'paused', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Admin Notifications & Alert Center
CREATE TABLE IF NOT EXISTS findine_admin_notifications (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical', 'success')),
  category TEXT NOT NULL DEFAULT 'system',
  target_tenant_code TEXT,
  action_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_admin_notifs_created
  ON findine_admin_notifications (created_at DESC);

-- 13. Login Rate Limiting Attempts
CREATE TABLE IF NOT EXISTS findine_admin_login_attempts (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Security Hardening: Enable Row Level Security (RLS) on all Findine backend tables.
-- Service role bypasses RLS; anon/authenticated keys are denied direct PostgREST access by default.
ALTER TABLE findine_admin_tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE findine_admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE findine_admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE findine_admin_platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE findine_admin_billing_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE findine_admin_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE findine_admin_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE findine_admin_feature_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE findine_admin_sms_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE findine_admin_system_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE findine_admin_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE findine_admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE findine_admin_login_attempts ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'findine_accounts',
    'findine_tenant_states',
    'findine_menus',
    'findine_payment_configs',
    'findine_payment_tx',
    'findine_queries',
    'findine_ip_sessions'
  ] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    END IF;
  END LOOP;
END $$;

-- 15. Append-Only Immutability Guards for Audit Logs & Billing Adjustments
CREATE OR REPLACE FUNCTION prevent_findine_immutable_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Records in % are immutable and cannot be modified or deleted.', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_immutable_admin_audit_logs ON findine_admin_audit_logs;
CREATE TRIGGER trg_immutable_admin_audit_logs
  BEFORE UPDATE OR DELETE ON findine_admin_audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION prevent_findine_immutable_mutation();

DROP TRIGGER IF EXISTS trg_immutable_admin_billing_adjustments ON findine_admin_billing_adjustments;
CREATE TRIGGER trg_immutable_admin_billing_adjustments
  BEFORE UPDATE OR DELETE ON findine_admin_billing_adjustments
  FOR EACH ROW
  EXECUTE FUNCTION prevent_findine_immutable_mutation();
