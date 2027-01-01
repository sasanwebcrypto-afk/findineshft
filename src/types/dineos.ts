export type OrderSource = 'pos' | 'qr' | 'waiter' | 'online';
export type OrderType = 'dine_in' | 'takeaway' | 'delivery';
export type OrderStatus =
  | 'new'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'completed'
  | 'cancelled'
  | 'refunded';

export type PaymentStatus = 'unpaid' | 'paid' | 'partial' | 'refunded';
export type PaymentMethod = 'cash' | 'upi' | 'card' | 'other';
export type TableStatus = 'available' | 'occupied' | 'reserved' | 'cleaning';
export type TableSessionStatus =
  | 'open'
  | 'payment_pending'
  | 'partially_paid'
  | 'paid'
  | 'closed'
  | 'cancelled';
export type BillStatus = TableSessionStatus;
export type StaffRole = 'owner' | 'manager' | 'cashier' | 'kitchen' | 'waiter' | 'super_admin';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  tenant_code: string;
  logo_url?: string | null;
  owner_id?: string | null;
  business_category: string;
  gstin?: string | null;
  fssai_license?: string | null;
  phone?: string | null;
  email?: string | null;
  google_business_name?: string | null;
  google_place_id?: string | null;
  google_maps_url?: string | null;
  google_review_url?: string | null;
  onboarding_step: number;
  onboarding_completed: boolean;
  created_at: string;
}

export interface Outlet {
  id: string;
  organization_id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  gstin?: string | null;
  cgst_rate: number;
  sgst_rate: number;
  igst_rate: number;
  tax_inclusive: boolean;
  upi_id?: string | null;
  printer_width: '58mm' | '80mm';
  is_active: boolean;
}

export interface StaffMember {
  id: string;
  organization_id: string;
  outlet_id?: string | null;
  name: string;
  email: string;
  phone?: string;
  role: StaffRole;
  pin_code?: string;
  permissions: Record<string, boolean>;
  is_active: boolean;
  created_at: string;
}

export interface MenuCategory {
  id: string;
  organization_id: string;
  outlet_id?: string | null;
  name: string;
  description?: string;
  sort_order: number;
  is_active: boolean;
}

export interface ProductVariant {
  id: string;
  menu_item_id: string;
  name: string;
  price_delta: number;
  is_default: boolean;
}

export interface ProductAddon {
  id: string;
  organization_id: string;
  name: string;
  price: number;
  is_active: boolean;
}

export interface MenuItem {
  id: string;
  organization_id: string;
  outlet_id?: string | null;
  category_id: string;
  name: string;
  description?: string;
  price: number;
  cost_price: number;
  image_url?: string;
  veg_type: 'veg' | 'non_veg' | 'egg';
  hsn_code: string;
  tax_rate: number;
  kitchen_station: string;
  prep_time_mins: number;
  is_available: boolean;
  is_featured?: boolean;
  is_bestseller?: boolean;
  is_chef_recommended?: boolean;
  is_beverage?: boolean;
  is_dessert?: boolean;
  time_window_ids?: string[];
  variants?: ProductVariant[];
  addon_ids?: string[];
}

export interface Ingredient {
  id: string;
  organization_id: string;
  outlet_id?: string | null;
  name: string;
  unit: string;
  current_stock: number;
  min_stock_alert: number;
  cost_per_unit: number;
  supplier_id?: string | null;
  updated_at: string;
}

export interface RecipeItem {
  id: string;
  menu_item_id: string;
  ingredient_id: string;
  quantity_required: number;
}

export interface Supplier {
  id: string;
  organization_id: string;
  name: string;
  contact_name?: string;
  phone?: string;
  email?: string;
  gstin?: string;
  address?: string;
}

export interface PurchaseOrder {
  id: string;
  organization_id: string;
  outlet_id?: string | null;
  supplier_id?: string | null;
  po_number: string;
  status: 'draft' | 'ordered' | 'received' | 'cancelled';
  total_amount: number;
  notes?: string;
  items: { ingredient_id: string; ingredient_name: string; quantity: number; unit_cost: number }[];
  created_at: string;
  received_at?: string | null;
}

export interface DiningTable {
  id: string;
  organization_id: string;
  outlet_id?: string | null;
  table_number: string;
  floor_name: string;
  capacity: number;
  status: TableStatus;
  qr_token: string;
  qr_enabled?: boolean;
  qr_expires_at?: string | null;
}

export interface Customer {
  id: string;
  organization_id: string;
  name: string;
  phone: string;
  email?: string;
  loyalty_points: number;
  total_spent: number;
  visit_count: number;
  tags: string[];
  created_at: string;
}

export interface Coupon {
  id: string;
  organization_id: string;
  code: string;
  discount_type: 'percent' | 'flat';
  discount_value: number;
  min_order_amount: number;
  max_discount?: number | null;
  valid_until?: string | null;
  usage_limit?: number | null;
  used_count: number;
  is_active: boolean;
}

export interface OrderItem {
  id: string;
  order_id: string;
  menu_item_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  variant_name?: string;
  addons?: { id: string; name: string; price: number }[];
  special_instructions?: string;
  kot_status: 'pending' | 'sent' | 'preparing' | 'ready';
  total_price: number;
}

export interface Order {
  id: string;
  organization_id: string;
  outlet_id: string;
  order_number: string;
  invoice_number?: string;
  table_session_id?: string | null;
  bill_id?: string | null;
  bill_number?: string | null;
  submission_number?: number;
  idempotency_key?: string | null;
  source: OrderSource;
  order_type: OrderType;
  table_id?: string | null;
  table_number?: string | null;
  customer_id?: string | null;
  customer_name?: string | null;
  staff_id?: string | null;
  status: OrderStatus;
  subtotal: number;
  discount_amount: number;
  coupon_code?: string | null;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_amount: number;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  special_instructions?: string;
  is_held?: boolean;
  payment_transaction_id?: string | null;
  items: OrderItem[];
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface KotTicket {
  id: string;
  organization_id: string;
  outlet_id: string;
  order_id: string;
  order_number: string;
  bill_id?: string | null;
  table_session_id?: string | null;
  submission_number?: number;
  table_number?: string | null;
  kot_number: string;
  station: string;
  items: { name: string; quantity: number; variant_name?: string; special_instructions?: string }[];
  status: 'new' | 'preparing' | 'ready';
  print_count?: number;
  created_at: string;
}

export interface TableSession {
  id: string;
  organization_id: string;
  outlet_id: string;
  table_id: string;
  table_number: string;
  qr_token: string;
  session_number: string;
  bill_id: string;
  bill_number: string;
  status: TableSessionStatus;
  guest_count?: number;
  opened_at: string;
  closed_at?: string | null;
  closed_by?: string | null;
  updated_at: string;
}

export interface BillPaymentRecord {
  id: string;
  bill_id: string;
  amount: number;
  method: PaymentMethod;
  reference_no?: string | null;
  payer_label?: string | null;
  recorded_by?: string | null;
  recorded_at: string;
  idempotency_key: string;
}

export interface BillAdjustmentRecord {
  id: string;
  bill_id: string;
  type: 'discount' | 'refund' | 'void_item' | 'service_charge' | 'tip';
  amount: number;
  reason: string;
  recorded_by?: string | null;
  recorded_at: string;
}

export interface TableBill {
  id: string;
  organization_id: string;
  outlet_id: string;
  table_id?: string | null;
  table_number?: string | null;
  session_id?: string | null;
  bill_number: string;
  order_ids: string[];
  submission_count: number;
  status: BillStatus;
  subtotal: number;
  discount_amount: number;
  coupon_code?: string | null;
  service_charge: number;
  tip_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_amount: number;
  paid_amount: number;
  remaining_balance: number;
  payments: BillPaymentRecord[];
  adjustments: BillAdjustmentRecord[];
  created_at: string;
  updated_at: string;
  closed_at?: string | null;
}

export interface InventoryTransaction {
  id: string;
  organization_id: string;
  outlet_id: string;
  ingredient_id: string;
  ingredient_name: string;
  order_id?: string | null;
  purchase_order_id?: string | null;
  reference_id?: string | null;
  type: 'order_deduction' | 'cancellation_reversal' | 'po_receipt' | 'manual_adjustment' | 'wastage';
  quantity_delta: number;
  balance_after?: number;
  unit: string;
  reason?: string;
  idempotency_key: string;
  created_at: string;
}

export interface PlatformFeeEntry {
  id: string;
  organization_id: string;
  outlet_id: string;
  order_id: string;
  order_number: string;
  fee_amount: number; // Strictly ₹1.00
  status: 'charged' | 'credited' | 'settled';
  idempotency_key: string;
  billed_at: string;
  settled_at?: string | null;
}

export interface Review {
  id: string;
  organization_id: string;
  outlet_id?: string | null;
  order_id?: string | null;
  customer_name: string;
  rating: number;
  comment: string;
  reply?: string | null;
  created_at: string;
}

export interface NotificationRecipient {
  id: string;
  name: string;
  phone: string;
  role: "owner" | "waiter";
  is_active: boolean;
  created_at: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  target_role: "owner" | "waiter" | "all";
  phone?: string;
  type: "inventory" | "daily_report" | "order_ready" | "review_request" | "info";
  action_url?: string;
  action_label?: string;
  is_read: boolean;
  created_at: string;
}

// ─── Next-Gen QR Ordering, Branding, Growth Studio & Funnel Analytics ──────

export type QrFontChoice = "inter" | "jakarta" | "serif";

export interface QrBrandTheme {
  primary_color: string;
  accent_color: string;
  bg_color: string;
  surface_color: string;
  text_color: string;
  font_family: QrFontChoice;
  hero_tagline?: string;
  hero_image_url?: string | null;
  card_radius: "md" | "xl" | "2xl";
  enable_pay_at_counter: boolean;
  enable_upi_now: boolean;
  guest_registration_optional: boolean;
}

export interface ProductPairingRule {
  id: string;
  name: string;
  source_type: "item" | "category";
  source_id: string;
  target_item_ids: string[];
  reason_label?: string;
  is_active: boolean;
  priority: number;
}

export interface MealBundle {
  id: string;
  outlet_id?: string | null;
  name: string;
  description?: string;
  item_ids: string[];
  bundle_price: number;
  image_url?: string | null;
  is_active: boolean;
  time_window_ids?: string[];
}

export interface MenuTimeWindow {
  id: string;
  name: string;
  start_hour: number;
  start_minute: number;
  end_hour: number;
  end_minute: number;
  days_of_week?: number[];
  is_active: boolean;
}

export interface QrAbTestConfig {
  enabled: boolean;
  experiment_name: string;
  variant_a_label: string;
  variant_b_label: string;
  variant_b_max_recommendations: number;
  variant_b_show_bundles_on_home: boolean;
}

export interface QrGrowthConfig {
  theme: QrBrandTheme;
  smart_recommendations_enabled: boolean;
  fbt_enabled: boolean;
  beverage_attach_enabled: boolean;
  dessert_attach_enabled: boolean;
  max_recommendations_per_view: number;
  pinned_bestseller_ids: string[];
  chef_recommended_ids: string[];
  pairing_rules: ProductPairingRule[];
  bundles: MealBundle[];
  time_windows: MenuTimeWindow[];
  ab_test: QrAbTestConfig;
}

export type QrFunnelEventType =
  | "qr_scan"
  | "menu_view"
  | "product_view"
  | "add_to_cart"
  | "recommendation_shown"
  | "recommendation_accepted"
  | "recommendation_rejected"
  | "bundle_accepted"
  | "checkout_start"
  | "payment_attempt"
  | "payment_failed"
  | "order_confirmed";

export interface QrFunnelEvent {
  id: string;
  organization_id: string;
  outlet_id: string;
  table_id?: string | null;
  table_number?: string | null;
  session_key: string;
  table_session_id?: string | null;
  order_id?: string | null;
  event_type: QrFunnelEventType;
  item_id?: string | null;
  item_name?: string | null;
  bundle_id?: string | null;
  rule_id?: string | null;
  is_beverage?: boolean;
  is_dessert?: boolean;
  addon_count?: number;
  revenue_amount?: number;
  ab_variant?: "A" | "B";
  dedup_key: string;
  created_at: string;
}
