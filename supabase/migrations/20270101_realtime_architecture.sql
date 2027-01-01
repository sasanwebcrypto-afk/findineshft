-- Findine Real-Time Event-Driven Architecture Migration
-- Idempotent DDL for monotonic realtime_events log, RLS lockdown, and Realtime publication

CREATE TABLE IF NOT EXISTS public.realtime_events (
  seq BIGSERIAL,
  event_id TEXT PRIMARY KEY,
  channel_topic TEXT NOT NULL,
  channel_scope TEXT NOT NULL
    CHECK (channel_scope IN ('tenant', 'branch', 'billing', 'qr_menu', 'qr_order', 'admin')),
  tenant_code TEXT,
  outlet_id TEXT,
  entity_id TEXT,
  event_type TEXT NOT NULL,
  version BIGINT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_realtime_events_topic_version
  ON public.realtime_events (channel_topic, version DESC);

CREATE INDEX IF NOT EXISTS idx_realtime_events_tenant_created
  ON public.realtime_events (tenant_code, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_realtime_events_seq
  ON public.realtime_events (seq DESC);

-- Enable Row-Level Security with ZERO public read/write policies:
-- Clients never read raw database rows anonymously; all snapshots & catch-up sync go through
-- Findine's authorized API endpoints, while sanitized push notifications travel over opaque HMAC topics.
DO $$
BEGIN
  IF to_regclass('public.realtime_events') IS NOT NULL THEN
    ALTER TABLE public.realtime_events ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- Ensure Postgres Changes publication includes core operational & billing tables when supported
DO $$
DECLARE
  tbl TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY[
      'findine_tenant_states',
      'findine_menus',
      'findine_admin_tenants',
      'findine_admin_notifications',
      'restaurant_subscriptions',
      'billing_invoices',
      'restaurant_access_control',
      'billing_transactions',
      'realtime_events'
    ]
    LOOP
      BEGIN
        IF to_regclass('public.' || tbl) IS NOT NULL THEN
          EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
        END IF;
      EXCEPTION WHEN duplicate_object THEN
        NULL;
      WHEN OTHERS THEN
        NULL;
      END;
    END LOOP;
  END IF;
END $$;
