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

-- BACKEND TRIGGER: IDEMPOTENT ₹1 PLATFORM FEE ON ORDER COMPLETION
CREATE OR REPLACE FUNCTION record_platform_fee_on_order_complete()
RETURNS TRIGGER AS $$
DECLARE
  dish_count NUMERIC(10,2);
BEGIN
  IF NEW.status = 'completed' AND (OLD.status IS DISTINCT FROM 'completed') THEN
    SELECT COALESCE(SUM(quantity), 1)::NUMERIC(10,2) INTO dish_count
    FROM order_items WHERE order_id = NEW.id;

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
      GREATEST(1.00, dish_count),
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
