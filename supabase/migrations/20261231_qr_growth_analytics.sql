-- Findine Next-Generation QR Ordering Redesign
-- Schema Extensions for QR Expiry/Toggle, Growth Studio Config, and Deduplicated Funnel Analytics

ALTER TABLE IF EXISTS public.dining_tables
  ADD COLUMN IF NOT EXISTS qr_enabled boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS qr_expires_at timestamptz NULL;

CREATE TABLE IF NOT EXISTS public.qr_funnel_events (
  id text PRIMARY KEY,
  organization_id text NOT NULL,
  outlet_id text,
  table_id text,
  table_number text,
  session_key text NOT NULL,
  table_session_id text,
  order_id text,
  event_type text NOT NULL,
  item_id text,
  item_name text,
  bundle_id text,
  rule_id text,
  is_beverage boolean DEFAULT false,
  is_dessert boolean DEFAULT false,
  addon_count integer DEFAULT 0,
  revenue_amount numeric(10,2) DEFAULT 0,
  ab_variant text DEFAULT 'A',
  dedup_key text NOT NULL UNIQUE,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qr_funnel_org_created
  ON public.qr_funnel_events (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_qr_funnel_event_type
  ON public.qr_funnel_events (organization_id, event_type);

DO $$
BEGIN
  IF to_regclass('public.qr_funnel_events') IS NOT NULL THEN
    ALTER TABLE public.qr_funnel_events ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;
