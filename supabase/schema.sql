-- DINEOS Complete Restaurant Management SaaS Schema
-- Business Model: ₹0/month + ₹1 per eligible completed order (idempotent backend ledger)

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. ORGANIZATIONS & OUTLETS
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  tenant_code TEXT UNIQUE NOT NULL,
  owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  business_category TEXT DEFAULT 'Cafe & Bistro',
  gstin TEXT,
  fssai_license TEXT,
  phone TEXT,
  email TEXT,
  onboarding_step INTEGER DEFAULT 1,
  onboarding_completed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS outlets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT,
  city TEXT,
  phone TEXT,
  gstin TEXT,
  cgst_rate NUMERIC(5,2) DEFAULT 2.50,
  sgst_rate NUMERIC(5,2) DEFAULT 2.50,
  igst_rate NUMERIC(5,2) DEFAULT 5.00,
  tax_inclusive BOOLEAN DEFAULT FALSE,
  upi_id TEXT,
  printer_width TEXT DEFAULT '80mm' CHECK (printer_width IN ('58mm', '80mm')),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. STAFF & PERMISSIONS
CREATE TABLE IF NOT EXISTS staff_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'cashier' CHECK (role IN ('owner', 'manager', 'cashier', 'kitchen', 'waiter', 'super_admin')),
  pin_code TEXT,
  permissions JSONB DEFAULT '{"pos":true,"orders":true,"kds":false,"menu":false,"inventory":false,"analytics":false,"billing":false,"settings":false}'::jsonb,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. MENU, CATEGORIES, VARIANTS & ADD-ONS
CREATE TABLE IF NOT EXISTS menu_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS menu_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE CASCADE,
  category_id UUID REFERENCES menu_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  cost_price NUMERIC(10,2) DEFAULT 0,
  image_url TEXT,
  veg_type TEXT DEFAULT 'veg' CHECK (veg_type IN ('veg', 'non_veg', 'egg')),
  hsn_code TEXT DEFAULT '996331',
  tax_rate NUMERIC(5,2) DEFAULT 5.00,
  kitchen_station TEXT DEFAULT 'Main Kitchen',
  prep_time_mins INTEGER DEFAULT 12,
  is_available BOOLEAN DEFAULT TRUE,
  is_featured BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_variants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_delta NUMERIC(10,2) DEFAULT 0,
  is_default BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS product_addons (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS menu_item_addons (
  menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  addon_id UUID NOT NULL REFERENCES product_addons(id) ON DELETE CASCADE,
  PRIMARY KEY (menu_item_id, addon_id)
);

-- 4. SUPPLIERS, INGREDIENTS, RECIPES & INVENTORY
CREATE TABLE IF NOT EXISTS suppliers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  contact_name TEXT,
  phone TEXT,
  email TEXT,
  gstin TEXT,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ingredients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'g',
  current_stock NUMERIC(12,3) DEFAULT 0,
  min_stock_alert NUMERIC(12,3) DEFAULT 10,
  cost_per_unit NUMERIC(10,2) DEFAULT 0,
  supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recipes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  quantity_required NUMERIC(12,3) NOT NULL DEFAULT 1,
  UNIQUE(menu_item_id, ingredient_id)
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  change_qty NUMERIC(12,3) NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('order_deduction', 'purchase', 'wastage', 'adjustment')),
  reference_id TEXT,
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE CASCADE,
  supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  po_number TEXT NOT NULL,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'ordered', 'received', 'cancelled')),
  total_amount NUMERIC(12,2) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  received_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  quantity NUMERIC(12,3) NOT NULL,
  unit_cost NUMERIC(10,2) NOT NULL
);

-- 5. TABLES & QR ORDERING
CREATE TABLE IF NOT EXISTS dining_tables (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  floor_name TEXT DEFAULT 'Main Floor',
  capacity INTEGER DEFAULT 4,
  status TEXT DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'reserved', 'cleaning')),
  qr_token TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. CUSTOMERS, LOYALTY, COUPONS & REVIEWS
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  loyalty_points INTEGER DEFAULT 0,
  total_spent NUMERIC(12,2) DEFAULT 0,
  visit_count INTEGER DEFAULT 0,
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coupons (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'flat')),
  discount_value NUMERIC(10,2) NOT NULL,
  min_order_amount NUMERIC(10,2) DEFAULT 0,
  max_discount NUMERIC(10,2),
  valid_from TIMESTAMPTZ DEFAULT NOW(),
  valid_until TIMESTAMPTZ,
  usage_limit INTEGER,
  used_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  UNIQUE(organization_id, code)
);

-- 7. ORDERS, KOTS & PAYMENTS
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'pos' CHECK (source IN ('pos', 'qr', 'waiter', 'online')),
  order_type TEXT NOT NULL DEFAULT 'dine_in' CHECK (order_type IN ('dine_in', 'takeaway', 'delivery')),
  table_id UUID REFERENCES dining_tables(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  staff_id UUID REFERENCES staff_members(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'accepted', 'preparing', 'ready', 'served', 'completed', 'cancelled', 'refunded')),
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12,2) DEFAULT 0,
  coupon_code TEXT,
  cgst_amount NUMERIC(12,2) DEFAULT 0,
  sgst_amount NUMERIC(12,2) DEFAULT 0,
  igst_amount NUMERIC(12,2) DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_status TEXT DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid', 'partial', 'refunded')),
  payment_method TEXT DEFAULT 'cash' CHECK (payment_method IN ('cash', 'upi', 'card', 'other')),
  special_instructions TEXT,
  is_held BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES menu_items(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(10,2) NOT NULL,
  variant_name TEXT,
  addons JSONB DEFAULT '[]'::jsonb,
  special_instructions TEXT,
  kot_status TEXT DEFAULT 'pending' CHECK (kot_status IN ('pending', 'sent', 'preparing', 'ready')),
  total_price NUMERIC(10,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS kot_tickets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  kot_number TEXT NOT NULL,
  station TEXT DEFAULT 'Main Kitchen',
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT DEFAULT 'new' CHECK (status IN ('new', 'preparing', 'ready')),
  printed_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('cash', 'upi', 'card', 'other')),
  reference_no TEXT,
  status TEXT DEFAULT 'success' CHECK (status IN ('success', 'pending', 'failed', 'refunded')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS loyalty_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  points_delta INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('earn', 'redeem', 'adjust')),
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE CASCADE,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  reply TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. IDEMPOTENT ₹1 PLATFORM FEE LEDGER (BACKEND-ONLY, ZERO DUPLICATES)
CREATE TABLE IF NOT EXISTS platform_fee_ledger (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  fee_amount NUMERIC(10,2) NOT NULL DEFAULT 1.00 CHECK (fee_amount >= 1.00),
  status TEXT NOT NULL DEFAULT 'charged' CHECK (status IN ('charged', 'credited', 'settled')),
  idempotency_key TEXT NOT NULL UNIQUE,
  billed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS platform_invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL UNIQUE,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  completed_orders_count INTEGER NOT NULL DEFAULT 0,
  total_fee_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'paid')),
  payment_reference TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  paid_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id UUID REFERENCES outlets(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info',
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- BACKEND TRIGGER: IDEMPOTENT FLAT ₹1 PLATFORM FEE PER ELIGIBLE ORDER
CREATE OR REPLACE FUNCTION record_platform_fee_on_order_complete()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'completed' AND (OLD.status IS DISTINCT FROM 'completed') THEN
    INSERT INTO platform_fee_ledger (
      organization_id,
      outlet_id,
      order_id,
      fee_amount,
      status,
      idempotency_key,
      billed_at
    )
    VALUES (
      NEW.organization_id,
      NEW.outlet_id,
      NEW.id,
      1.00,
      'charged',
      'order_fee_' || NEW.id::text,
      NOW()
    )
    ON CONFLICT (order_id) DO NOTHING;

    IF NEW.completed_at IS NULL THEN
      NEW.completed_at = NOW();
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_record_platform_fee ON orders;
CREATE TRIGGER trg_record_platform_fee
  BEFORE UPDATE OF status ON orders
  FOR EACH ROW
  EXECUTE FUNCTION record_platform_fee_on_order_complete();

-- ROW LEVEL SECURITY (ORGANIZATION ISOLATION)
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE dining_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE kot_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_fee_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Enable Supabase Realtime on orders and kot_tickets
ALTER PUBLICATION supabase_realtime ADD TABLE orders;
ALTER PUBLICATION supabase_realtime ADD TABLE kot_tickets;
ALTER PUBLICATION supabase_realtime ADD TABLE dining_tables;

-- 9. FINDINE HIGH-THROUGHPUT RUNTIME TABLES & PRODUCTION INDEXES
CREATE TABLE IF NOT EXISTS findine_tenant_states (
  tenant_code TEXT PRIMARY KEY,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_tenant_states_updated_at
  ON findine_tenant_states (updated_at DESC);

CREATE TABLE IF NOT EXISTS findine_menus (
  org_id TEXT PRIMARY KEY,
  org_name TEXT,
  tenant_code TEXT,
  qr_tokens JSONB NOT NULL DEFAULT '[]'::jsonb,
  categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  menu_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  addons JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_menus_tenant_code
  ON findine_menus (tenant_code);
CREATE INDEX IF NOT EXISTS idx_findine_menus_qr_tokens_gin
  ON findine_menus USING GIN (qr_tokens);
CREATE INDEX IF NOT EXISTS idx_findine_menus_updated_at
  ON findine_menus (updated_at DESC);

CREATE TABLE IF NOT EXISTS findine_accounts (
  email TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  owner_name TEXT,
  rest_name TEXT,
  org_id TEXT,
  tenant_code TEXT,
  role TEXT DEFAULT 'owner',
  city TEXT,
  phone TEXT,
  verified BOOLEAN DEFAULT FALSE,
  verification_code TEXT,
  verification_expires_at TIMESTAMPTZ,
  reset_token TEXT,
  reset_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_accounts_tenant_code
  ON findine_accounts (tenant_code);
CREATE INDEX IF NOT EXISTS idx_findine_accounts_reset_token
  ON findine_accounts (reset_token) WHERE reset_token IS NOT NULL;

CREATE TABLE IF NOT EXISTS findine_admin_tenants (
  id TEXT PRIMARY KEY,
  tenant_code TEXT NOT NULL,
  restaurant_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  city TEXT DEFAULT '',
  blocked BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_at TIMESTAMPTZ,
  total_orders INTEGER NOT NULL DEFAULT 0,
  settled_income NUMERIC(12,2) NOT NULL DEFAULT 0,
  pending_payment NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_admin_tenants_email
  ON findine_admin_tenants (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_findine_admin_tenants_code
  ON findine_admin_tenants (tenant_code);

CREATE TABLE IF NOT EXISTS findine_payment_configs (
  org_id TEXT PRIMARY KEY,
  tenant_code TEXT,
  qr_tokens JSONB DEFAULT '[]'::jsonb,
  provider TEXT NOT NULL DEFAULT 'youpi_pg',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  upi_vpa TEXT NOT NULL,
  merchant_name TEXT NOT NULL,
  youpi_api_url TEXT,
  youpi_merchant_id TEXT,
  youpi_api_key TEXT,
  youpi_webhook_secret TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_payment_configs_code
  ON findine_payment_configs (tenant_code);
CREATE INDEX IF NOT EXISTS idx_findine_payment_configs_qr_tokens_gin
  ON findine_payment_configs USING GIN (qr_tokens);

CREATE TABLE IF NOT EXISTS findine_payment_tx (
  id TEXT PRIMARY KEY,
  org_id TEXT,
  tenant_code TEXT,
  order_ref TEXT,
  amount NUMERIC(12,2) NOT NULL,
  upi_vpa TEXT,
  merchant_name TEXT,
  upi_uri TEXT,
  youpi_payment_id TEXT,
  youpi_checkout_url TEXT,
  utr TEXT,
  customer_name TEXT,
  customer_phone TEXT,
  status TEXT NOT NULL DEFAULT 'INITIATED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_payment_tx_org_created
  ON findine_payment_tx (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_findine_payment_tx_code_created
  ON findine_payment_tx (tenant_code, created_at DESC);

CREATE TABLE IF NOT EXISTS findine_ip_sessions (
  ip TEXT PRIMARY KEY,
  email TEXT,
  name TEXT,
  phone TEXT,
  role TEXT DEFAULT 'owner',
  tenant_code TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_ip_sessions_phone
  ON findine_ip_sessions (phone) WHERE phone IS NOT NULL;

CREATE TABLE IF NOT EXISTS findine_queries (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  restaurant TEXT DEFAULT '',
  subject TEXT DEFAULT 'General Inquiry',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  admin_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_queries_created_at
  ON findine_queries (created_at DESC);


-- 10. FINDINE ENTERPRISE SUPER ADMIN PANEL TABLES (mirrors supabase/migrations/20261230_super_admin.sql)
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

CREATE TABLE IF NOT EXISTS findine_admin_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'read_only_analyst',
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  token_version INTEGER NOT NULL DEFAULT 1,
  last_login_at TIMESTAMPTZ,
  last_login_ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
  result TEXT NOT NULL DEFAULT 'success',
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_findine_admin_audit_created
  ON findine_admin_audit_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS findine_admin_platform_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  platform_name TEXT NOT NULL DEFAULT 'Findine',
  brand_tagline TEXT NOT NULL DEFAULT '₹0/month + ₹1 per eligible order',
  support_email TEXT NOT NULL DEFAULT 'findine.cafe@gmail.com',
  support_phone TEXT NOT NULL DEFAULT '7359399121',
  primary_color TEXT NOT NULL DEFAULT '#176B50',
  fee_per_order_inr NUMERIC(10,2) NOT NULL DEFAULT 1.00,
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
  maintenance_message TEXT DEFAULT 'Scheduled maintenance in progress.',
  sms_gateway_provider TEXT NOT NULL DEFAULT 'fast2sms',
  email_sender TEXT NOT NULL DEFAULT 'findine.cafe@gmail.com',
  payment_gateway_default TEXT NOT NULL DEFAULT 'youpi_pg',
  webhooks_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS findine_admin_billing_adjustments (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  tenant_id TEXT NOT NULL,
  tenant_code TEXT NOT NULL,
  outlet_id TEXT,
  order_id TEXT,
  entry_type TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL,
  reason TEXT NOT NULL,
  reference_no TEXT,
  admin_id TEXT,
  admin_email TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
  status TEXT NOT NULL DEFAULT 'pending',
  review_notes TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
  priority TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'open',
  assigned_to TEXT,
  internal_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  csat_rating INTEGER,
  first_response_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'contact',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS findine_admin_feature_events (
  id TEXT PRIMARY KEY,
  tenant_code TEXT,
  org_id TEXT,
  outlet_id TEXT,
  feature_key TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'usage',
  status TEXT NOT NULL DEFAULT 'success',
  latency_ms INTEGER,
  error_message TEXT,
  meta JSONB DEFAULT '{}'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS findine_admin_sms_logs (
  id TEXT PRIMARY KEY,
  tenant_code TEXT,
  restaurant_name TEXT,
  recipient_role TEXT NOT NULL DEFAULT 'waiter',
  phone_masked TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'fast2sms',
  status TEXT NOT NULL,
  message_preview TEXT,
  error_message TEXT,
  latency_ms INTEGER,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS findine_admin_system_events (
  id TEXT PRIMARY KEY,
  service TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'low',
  event_type TEXT NOT NULL,
  message TEXT NOT NULL,
  latency_ms INTEGER,
  status_code INTEGER,
  ip_address TEXT,
  meta JSONB DEFAULT '{}'::jsonb,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS findine_admin_notifications (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  category TEXT NOT NULL DEFAULT 'system',
  target_tenant_code TEXT,
  action_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS findine_admin_login_attempts (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- SECTION 11: FINDINE 2.0 PERSISTENT TABLE SESSIONS & CONSOLIDATED BILLING
-- ============================================================================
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

-- ============================================================================
-- SECTION 12: NEXT-GEN QR ORDERING FUNNEL ANALYTICS & QR LIFECYCLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS qr_funnel_events (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  outlet_id TEXT,
  table_id TEXT,
  table_number TEXT,
  session_key TEXT NOT NULL,
  table_session_id TEXT,
  order_id TEXT,
  event_type TEXT NOT NULL,
  item_id TEXT,
  item_name TEXT,
  bundle_id TEXT,
  rule_id TEXT,
  is_beverage BOOLEAN NOT NULL DEFAULT FALSE,
  is_dessert BOOLEAN NOT NULL DEFAULT FALSE,
  addon_count INTEGER NOT NULL DEFAULT 0,
  revenue_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  ab_variant TEXT NOT NULL DEFAULT 'A',
  dedup_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_qr_funnel_org_created
  ON qr_funnel_events (organization_id, created_at DESC);

-- ============================================================================
-- SECTION 13: 30-DAY USAGE BILLING & ADMIN ACCESS CONTROL SYSTEM
-- ============================================================================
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

-- ============================================================================
-- SECTION 14: REAL-TIME EVENT ARCHITECTURE & PUBLICATION
-- ============================================================================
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
