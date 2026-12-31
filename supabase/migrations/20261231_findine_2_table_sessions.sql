-- Findine 2.0 — Persistent Table Sessions, Consolidated Bills, Split Payments & Inventory Ledger
-- Backward-compatible, idempotent DDL (safe to re-run)

-- 1. Persistent Table Sessions (one active occupancy per dining table)
CREATE TABLE IF NOT EXISTS table_sessions (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  table_id TEXT NOT NULL,
  table_number TEXT NOT NULL,
  qr_token TEXT,
  session_number TEXT NOT NULL,
  bill_id TEXT NOT NULL,
  bill_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'payment_pending', 'partially_paid', 'paid', 'closed', 'cancelled')),
  guest_count INTEGER NOT NULL DEFAULT 1,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  closed_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Guarantees concurrency safety: at most ONE active occupancy session per table!
CREATE UNIQUE INDEX IF NOT EXISTS uq_table_sessions_one_active_per_table
  ON table_sessions (table_id)
  WHERE status IN ('open', 'payment_pending', 'partially_paid', 'paid');

CREATE INDEX IF NOT EXISTS idx_table_sessions_org_status
  ON table_sessions (organization_id, outlet_id, status);

-- 2. Consolidated Table Bills (holds multiple order submissions per dining session)
CREATE TABLE IF NOT EXISTS table_bills (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  table_id TEXT,
  table_number TEXT,
  session_id TEXT REFERENCES table_sessions(id) ON DELETE SET NULL,
  bill_number TEXT NOT NULL,
  submission_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'payment_pending', 'partially_paid', 'paid', 'closed', 'cancelled')),
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  coupon_code TEXT,
  service_charge NUMERIC(12,2) NOT NULL DEFAULT 0,
  tip_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  cgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  sgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  igst_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  remaining_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_table_bills_session
  ON table_bills (session_id);
CREATE INDEX IF NOT EXISTS idx_table_bills_org_status
  ON table_bills (organization_id, outlet_id, status, created_at DESC);

-- 3. Immutable Split / Partial Bill Payments
CREATE TABLE IF NOT EXISTS bill_payments (
  id TEXT PRIMARY KEY,
  bill_id TEXT NOT NULL REFERENCES table_bills(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL CHECK (method IN ('cash', 'upi', 'card', 'other')),
  reference_no TEXT,
  payer_label TEXT,
  recorded_by TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bill_payments_bill
  ON bill_payments (bill_id, recorded_at DESC);

-- 4. Auditable Inventory Deduction & Reversal Transactions
CREATE TABLE IF NOT EXISTS inventory_transactions (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  outlet_id TEXT NOT NULL,
  ingredient_id TEXT NOT NULL,
  ingredient_name TEXT NOT NULL,
  order_id TEXT,
  purchase_order_id TEXT,
  type TEXT NOT NULL CHECK (type IN ('order_deduction', 'cancellation_reversal', 'po_receipt', 'manual_adjustment', 'wastage')),
  quantity_delta NUMERIC(12,3) NOT NULL,
  unit TEXT NOT NULL DEFAULT 'g',
  reason TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_tx_org_created
  ON inventory_transactions (organization_id, outlet_id, created_at DESC);

-- 5. Extend orders & kot_tickets with non-breaking session/bill linkage columns
DO $$
BEGIN
  IF to_regclass('public.orders') IS NOT NULL THEN
    ALTER TABLE orders
      ADD COLUMN IF NOT EXISTS table_session_id TEXT,
      ADD COLUMN IF NOT EXISTS bill_id TEXT,
      ADD COLUMN IF NOT EXISTS bill_number TEXT,
      ADD COLUMN IF NOT EXISTS submission_number INTEGER DEFAULT 1,
      ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_idempotency_key
      ON orders (organization_id, idempotency_key)
      WHERE idempotency_key IS NOT NULL;
  END IF;

  IF to_regclass('public.kot_tickets') IS NOT NULL THEN
    ALTER TABLE kot_tickets
      ADD COLUMN IF NOT EXISTS bill_id TEXT,
      ADD COLUMN IF NOT EXISTS table_session_id TEXT,
      ADD COLUMN IF NOT EXISTS submission_number INTEGER DEFAULT 1,
      ADD COLUMN IF NOT EXISTS print_count INTEGER DEFAULT 0;
  END IF;
END $$;

-- 6. Enable RLS (deny-all default for anon/authenticated; service role bypasses)
ALTER TABLE table_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE table_bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE bill_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_transactions ENABLE ROW LEVEL SECURITY;
