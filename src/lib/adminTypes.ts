export type AdminRole =
  | "super_admin"
  | "platform_admin"
  | "finance_manager"
  | "support_manager"
  | "operations_manager"
  | "read_only_analyst";

export type AdminPermission =
  | "overview:read"
  | "tenants:read"
  | "tenants:manage"
  | "tenants:suspend"
  | "applications:manage"
  | "outlets:read"
  | "orders:read"
  | "orders:manage"
  | "billing:read"
  | "billing:manage"
  | "billing:export"
  | "payments:read"
  | "customers:read"
  | "customers:pii"
  | "analytics:read"
  | "operations:read"
  | "marketing:manage"
  | "support:read"
  | "support:manage"
  | "notifications:manage"
  | "system:read"
  | "integrations:read"
  | "security:read"
  | "audit:read"
  | "users:manage"
  | "settings:read"
  | "settings:manage"
  | "settings:billing_rate";

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  "overview:read",
  "tenants:read",
  "tenants:manage",
  "tenants:suspend",
  "applications:manage",
  "outlets:read",
  "orders:read",
  "orders:manage",
  "billing:read",
  "billing:manage",
  "billing:export",
  "payments:read",
  "customers:read",
  "customers:pii",
  "analytics:read",
  "operations:read",
  "marketing:manage",
  "support:read",
  "support:manage",
  "notifications:manage",
  "system:read",
  "integrations:read",
  "security:read",
  "audit:read",
  "users:manage",
  "settings:read",
  "settings:manage",
  "settings:billing_rate",
];

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "Super Admin",
  platform_admin: "Platform Administrator",
  finance_manager: "Finance Manager",
  support_manager: "Support Manager",
  operations_manager: "Operations Manager",
  read_only_analyst: "Read-Only Analyst",
};

export const ROLE_DEFAULT_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  super_admin: [...ALL_ADMIN_PERMISSIONS],
  platform_admin: [
    "overview:read",
    "tenants:read",
    "tenants:manage",
    "tenants:suspend",
    "applications:manage",
    "outlets:read",
    "orders:read",
    "billing:read",
    "payments:read",
    "customers:read",
    "analytics:read",
    "operations:read",
    "marketing:manage",
    "support:read",
    "support:manage",
    "notifications:manage",
    "system:read",
    "integrations:read",
    "security:read",
    "audit:read",
    "settings:read",
    "settings:manage",
  ],
  finance_manager: [
    "overview:read",
    "tenants:read",
    "outlets:read",
    "orders:read",
    "billing:read",
    "billing:manage",
    "billing:export",
    "payments:read",
    "analytics:read",
    "audit:read",
    "settings:read",
  ],
  support_manager: [
    "overview:read",
    "tenants:read",
    "outlets:read",
    "orders:read",
    "customers:read",
    "support:read",
    "support:manage",
    "notifications:manage",
    "operations:read",
  ],
  operations_manager: [
    "overview:read",
    "tenants:read",
    "tenants:manage",
    "applications:manage",
    "outlets:read",
    "orders:read",
    "operations:read",
    "analytics:read",
    "system:read",
    "integrations:read",
    "notifications:manage",
  ],
  read_only_analyst: [
    "overview:read",
    "tenants:read",
    "outlets:read",
    "orders:read",
    "billing:read",
    "payments:read",
    "analytics:read",
    "operations:read",
    "system:read",
  ],
};

export interface AdminUserRecord {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  role: AdminRole;
  permissions: Partial<Record<AdminPermission, boolean>>;
  is_active: boolean;
  two_factor_enabled: boolean;
  token_version: number;
  last_login_at?: string | null;
  last_login_ip?: string | null;
  created_at: string;
  updated_at: string;
}

export type PublicAdminUser = Omit<AdminUserRecord, "password_hash">;

export interface AdminSessionPayload {
  sub: string;
  email: string;
  name: string;
  role: AdminRole;
  permissions: AdminPermission[];
  tv: number;
  exp: number;
}

export interface AuditLogEntry {
  id: string;
  admin_id: string;
  admin_email: string;
  admin_role: string;
  action: string;
  target_entity: string;
  target_id?: string | null;
  previous_value?: Record<string, unknown> | null;
  new_value?: Record<string, unknown> | null;
  ip_address?: string | null;
  result: "success" | "failure" | "denied";
  reason?: string | null;
  created_at: string;
}

export interface PlatformSettings {
  id: string;
  platform_name: string;
  brand_tagline: string;
  support_email: string;
  support_phone: string;
  primary_color: string;
  fee_per_order_inr: number;
  currency: string;
  eligible_order_statuses: string[];
  exclude_cancelled: boolean;
  exclude_refunded: boolean;
  exclude_test_orders: boolean;
  billing_cycle_days: number;
  inactivity_days_threshold: number;
  churn_days_threshold: number;
  session_timeout_hours: number;
  max_failed_logins: number;
  lockout_minutes: number;
  require_2fa_for_super_admin: boolean;
  maintenance_mode: boolean;
  maintenance_message: string;
  sms_gateway_provider: string;
  email_sender: string;
  payment_gateway_default: string;
  webhooks_enabled: boolean;
  updated_by?: string | null;
  updated_at: string;
}

export interface BillingAdjustment {
  id: string;
  idempotency_key: string;
  tenant_id: string;
  tenant_code: string;
  outlet_id?: string | null;
  order_id?: string | null;
  entry_type: "charge" | "settlement" | "refund" | "reversal" | "adjustment";
  amount: number;
  reason: string;
  reference_no?: string | null;
  admin_id?: string | null;
  admin_email?: string | null;
  is_demo?: boolean;
  created_at: string;
}

export interface RestaurantApplication {
  id: string;
  restaurant_name: string;
  owner_name: string;
  email: string;
  phone?: string;
  city?: string;
  state_name?: string;
  business_category: string;
  gstin?: string | null;
  fssai_license?: string | null;
  outlets_requested: number;
  acquisition_channel: string;
  status: "pending" | "under_review" | "approved" | "rejected";
  review_notes?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export type TicketStatus =
  | "open"
  | "in_progress"
  | "waiting_customer"
  | "resolved"
  | "closed";

export type TicketPriority = "low" | "medium" | "high" | "critical";

export interface SupportTicketMessage {
  id: string;
  sender: "customer" | "admin";
  sender_name: string;
  body: string;
  internal?: boolean;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  ticket_number: string;
  tenant_id?: string | null;
  tenant_code?: string | null;
  restaurant_name?: string;
  contact_name: string;
  contact_email: string;
  contact_phone?: string;
  subject: string;
  description: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  assigned_to?: string | null;
  internal_notes: SupportTicketMessage[];
  messages: SupportTicketMessage[];
  csat_rating?: number | null;
  first_response_at?: string | null;
  resolved_at?: string | null;
  source: string;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export interface FeatureEventRecord {
  id: string;
  tenant_code?: string | null;
  org_id?: string | null;
  outlet_id?: string | null;
  feature_key: string;
  event_type: string;
  status: "success" | "failure";
  latency_ms?: number | null;
  error_message?: string | null;
  meta?: Record<string, unknown>;
  is_demo?: boolean;
  created_at: string;
}

export interface SmsLogRecord {
  id: string;
  tenant_code?: string | null;
  restaurant_name?: string | null;
  recipient_role: string;
  phone_masked: string;
  provider: string;
  status: "sent" | "delivered" | "failed" | "email_fallback" | "logged";
  message_preview?: string | null;
  error_message?: string | null;
  latency_ms?: number | null;
  is_demo?: boolean;
  created_at: string;
}

export interface SystemEventRecord {
  id: string;
  service: string;
  severity: "low" | "medium" | "high" | "critical";
  event_type: string;
  message: string;
  latency_ms?: number | null;
  status_code?: number | null;
  ip_address?: string | null;
  meta?: Record<string, unknown>;
  resolved: boolean;
  created_at: string;
}

export interface MarketingCampaign {
  id: string;
  name: string;
  channel: string;
  city: string;
  referral_code?: string | null;
  spend_inr: number;
  visitors: number;
  demos: number;
  signups: number;
  activated: number;
  status: "draft" | "active" | "paused" | "completed";
  created_at: string;
  updated_at: string;
}

export interface AdminNotificationRecord {
  id: string;
  title: string;
  message: string;
  severity: "info" | "warning" | "critical" | "success";
  category: string;
  target_tenant_code?: string | null;
  action_url?: string | null;
  is_read: boolean;
  created_by?: string | null;
  created_at: string;
}

export type DateRangePreset =
  | "today"
  | "yesterday"
  | "7d"
  | "30d"
  | "90d"
  | "this_month"
  | "last_month"
  | "this_year"
  | "all"
  | "custom";

export function resolveDateBounds(
  preset: string | null | undefined,
  fromStr?: string | null,
  toStr?: string | null
): { startMs: number; endMs: number; preset: DateRangePreset; label: string } {
  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  switch (preset) {
    case "today":
      return {
        startMs: startOfToday.getTime(),
        endMs: endOfToday.getTime(),
        preset: "today",
        label: "Today",
      };
    case "yesterday": {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 1);
      const e = new Date(endOfToday);
      e.setDate(e.getDate() - 1);
      return { startMs: s.getTime(), endMs: e.getTime(), preset: "yesterday", label: "Yesterday" };
    }
    case "7d": {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 6);
      return { startMs: s.getTime(), endMs: endOfToday.getTime(), preset: "7d", label: "Last 7 Days" };
    }
    case "90d": {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 89);
      return { startMs: s.getTime(), endMs: endOfToday.getTime(), preset: "90d", label: "Last 90 Days" };
    }
    case "this_month": {
      const s = new Date(now.getFullYear(), now.getMonth(), 1);
      return { startMs: s.getTime(), endMs: endOfToday.getTime(), preset: "this_month", label: "This Month" };
    }
    case "last_month": {
      const s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return { startMs: s.getTime(), endMs: e.getTime(), preset: "last_month", label: "Last Month" };
    }
    case "this_year": {
      const s = new Date(now.getFullYear(), 0, 1);
      return { startMs: s.getTime(), endMs: endOfToday.getTime(), preset: "this_year", label: "This Year" };
    }
    case "all":
      return { startMs: 0, endMs: endOfToday.getTime(), preset: "all", label: "All Time" };
    case "custom": {
      const s = fromStr ? Date.parse(fromStr) : NaN;
      const e = toStr ? Date.parse(toStr) : NaN;
      if (Number.isFinite(s) && Number.isFinite(e)) {
        const endDate = new Date(e);
        endDate.setHours(23, 59, 59, 999);
        return {
          startMs: Math.min(s, endDate.getTime()),
          endMs: Math.max(s, endDate.getTime()),
          preset: "custom",
          label: `${fromStr} → ${toStr}`,
        };
      }
      break;
    }
    default:
      break;
  }

  const s = new Date(startOfToday);
  s.setDate(s.getDate() - 29);
  return { startMs: s.getTime(), endMs: endOfToday.getTime(), preset: "30d", label: "Last 30 Days" };
}

export function resolveEffectivePermissions(
  role: AdminRole,
  overrides?: Partial<Record<AdminPermission, boolean>> | null
): AdminPermission[] {
  const base = new Set<AdminPermission>(ROLE_DEFAULT_PERMISSIONS[role] || []);
  if (overrides && typeof overrides === "object") {
    for (const [k, v] of Object.entries(overrides)) {
      if (!ALL_ADMIN_PERMISSIONS.includes(k as AdminPermission)) continue;
      if (v === true) base.add(k as AdminPermission);
      else if (v === false) base.delete(k as AdminPermission);
    }
  }
  return Array.from(base);
}

export function hasPermission(
  session: { role?: AdminRole | string; permissions?: string[] } | null | undefined,
  perm: AdminPermission
): boolean {
  if (!session) return false;
  if (session.role === "super_admin") return true;
  return Array.isArray(session.permissions) && session.permissions.includes(perm);
}
