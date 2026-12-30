import crypto from "crypto";
import fs from "fs";
import path from "path";
import os from "os";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type {
  AdminNotificationRecord,
  BillingAdjustment,
  FeatureEventRecord,
  MarketingCampaign,
  PlatformSettings,
  RestaurantApplication,
  SmsLogRecord,
  SupportTicket,
  SystemEventRecord,
} from "@/lib/adminTypes";
import type { SupportQuery } from "@/app/api/queries/route";

const SETTINGS_FILE = path.join(os.tmpdir(), "findine_admin_settings.json");
const ADJ_FILE = path.join(os.tmpdir(), "findine_admin_billing_adj.json");
const APPS_FILE = path.join(os.tmpdir(), "findine_admin_apps.json");
const TICKETS_FILE = path.join(os.tmpdir(), "findine_admin_tickets.json");
const FEATURE_FILE = path.join(os.tmpdir(), "findine_admin_feature_events.json");
const SMS_LOG_FILE = path.join(os.tmpdir(), "findine_admin_sms_logs.json");
const SYS_EVENT_FILE = path.join(os.tmpdir(), "findine_admin_sys_events.json");
const CAMPAIGN_FILE = path.join(os.tmpdir(), "findine_admin_campaigns.json");
const NOTIF_FILE = path.join(os.tmpdir(), "findine_admin_notifs.json");
const QUERIES_FILE = path.join(os.tmpdir(), "findine_admin_queries.json");

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  id: "default",
  platform_name: "Findine",
  brand_tagline: "₹0/month + ₹1 per eligible order",
  support_email: "findine.cafe@gmail.com",
  support_phone: "7359399121",
  primary_color: "#176B50",
  fee_per_order_inr: 1,
  currency: "INR",
  eligible_order_statuses: ["completed", "served"],
  exclude_cancelled: true,
  exclude_refunded: true,
  exclude_test_orders: true,
  billing_cycle_days: 30,
  inactivity_days_threshold: 14,
  churn_days_threshold: 30,
  session_timeout_hours: 24,
  max_failed_logins: 5,
  lockout_minutes: 15,
  require_2fa_for_super_admin: false,
  maintenance_mode: false,
  maintenance_message: "Scheduled maintenance in progress. Please check back shortly.",
  sms_gateway_provider: "fast2sms",
  email_sender: "findine.cafe@gmail.com",
  payment_gateway_default: "youpi_pg",
  webhooks_enabled: true,
  updated_by: null,
  updated_at: new Date().toISOString(),
};

function readJson<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(filePath: string, value: T): void {
  try {
    fs.writeFileSync(filePath, JSON.stringify(value, null, 2), "utf8");
  } catch {
    // ignore read-only fs errors
  }
}

export function maskPhone(phone?: string | null): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 4) return digits || "—";
  return `${"*".repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

// ---------- Platform Settings ----------
export async function getPlatformSettingsDb(): Promise<PlatformSettings> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_platform_settings")
        .select("*")
        .eq("id", "default")
        .maybeSingle();
      if (data) {
        return {
          ...DEFAULT_PLATFORM_SETTINGS,
          ...(data as Partial<PlatformSettings>),
          fee_per_order_inr: Number(data.fee_per_order_inr ?? 1),
          eligible_order_statuses: Array.isArray(data.eligible_order_statuses)
            ? data.eligible_order_statuses
            : DEFAULT_PLATFORM_SETTINGS.eligible_order_statuses,
        };
      }
    } catch {
      // fallback
    }
  }
  const local = readJson<Partial<PlatformSettings> | null>(SETTINGS_FILE, null);
  return local ? { ...DEFAULT_PLATFORM_SETTINGS, ...local } : DEFAULT_PLATFORM_SETTINGS;
}

export async function savePlatformSettingsDb(
  patch: Partial<PlatformSettings>,
  adminEmail: string
): Promise<PlatformSettings> {
  const current = await getPlatformSettingsDb();
  const next: PlatformSettings = {
    ...current,
    ...patch,
    id: "default",
    fee_per_order_inr: Math.max(
      0,
      Number(patch.fee_per_order_inr ?? current.fee_per_order_inr ?? 1)
    ),
    updated_by: adminEmail,
    updated_at: new Date().toISOString(),
  };
  writeJson(SETTINGS_FILE, next);

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb
        .from("findine_admin_platform_settings")
        .upsert(next, { onConflict: "id" });
    } catch {
      // ignore if migration not yet applied
    }
  }
  return next;
}

// ---------- Immutable Billing Adjustments ----------
export async function listBillingAdjustmentsDb(
  limit = 500
): Promise<BillingAdjustment[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_billing_adjustments")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (Array.isArray(data) && data.length > 0) {
        return data.map((d) => ({
          ...(d as BillingAdjustment),
          amount: Number(d.amount || 0),
        }));
      }
    } catch {
      // fallback
    }
  }
  return readJson<BillingAdjustment[]>(ADJ_FILE, []).slice(0, limit);
}

export async function createBillingAdjustmentDb(
  input: Omit<BillingAdjustment, "id" | "created_at">
): Promise<{ created: boolean; adjustment: BillingAdjustment }> {
  const existing = await listBillingAdjustmentsDb(1000);
  const dup = existing.find((a) => a.idempotency_key === input.idempotency_key);
  if (dup) {
    return { created: false, adjustment: dup };
  }

  const adj: BillingAdjustment = {
    ...input,
    id: `adj-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    amount: Number(Number(input.amount || 0).toFixed(2)),
    created_at: new Date().toISOString(),
  };
  writeJson(ADJ_FILE, [adj, ...existing].slice(0, 1000));

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("findine_admin_billing_adjustments").insert(adj);
    } catch {
      // ignore if migration missing
    }
  }
  return { created: true, adjustment: adj };
}

// ---------- Restaurant Applications ----------
export async function listApplicationsDb(): Promise<RestaurantApplication[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_applications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300);
      if (Array.isArray(data) && data.length > 0) {
        return data as RestaurantApplication[];
      }
    } catch {
      // fallback
    }
  }
  return readJson<RestaurantApplication[]>(APPS_FILE, []);
}

export async function upsertApplicationDb(
  app: RestaurantApplication
): Promise<RestaurantApplication> {
  const list = readJson<RestaurantApplication[]>(APPS_FILE, []);
  const nextRec = { ...app, updated_at: new Date().toISOString() };
  const idx = list.findIndex((a) => a.id === app.id);
  const next =
    idx >= 0 ? list.map((a, i) => (i === idx ? nextRec : a)) : [nextRec, ...list];
  writeJson(APPS_FILE, next);

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb
        .from("findine_admin_applications")
        .upsert(nextRec, { onConflict: "id" });
    } catch {
      // ignore
    }
  }
  return nextRec;
}

// ---------- Enterprise Support Tickets (unified w/ findine_queries) ----------
function queryToTicket(q: SupportQuery): SupportTicket {
  const statusMap: Record<string, SupportTicket["status"]> = {
    open: "open",
    in_progress: "in_progress",
    resolved: "resolved",
  };
  return {
    id: q.id,
    ticket_number: `TKT-${q.id.replace(/[^A-Za-z0-9]/g, "").slice(-6).toUpperCase()}`,
    restaurant_name: q.restaurant || "",
    contact_name: q.name,
    contact_email: q.email,
    contact_phone: q.phone || "",
    subject: q.subject || "General Inquiry",
    description: q.message,
    category: "general",
    priority: "medium",
    status: statusMap[q.status] || "open",
    internal_notes: [],
    messages: q.admin_reply
      ? [
          {
            id: `msg-${q.id}`,
            sender: "admin",
            sender_name: "Support Team",
            body: q.admin_reply,
            created_at: q.updated_at || q.created_at,
          },
        ]
      : [],
    source: q.source || "contact",
    created_at: q.created_at,
    updated_at: q.updated_at || q.created_at,
    resolved_at: q.status === "resolved" ? q.updated_at || q.created_at : null,
  };
}

export async function listSupportTicketsDb(): Promise<SupportTicket[]> {
  const byId = new Map<string, SupportTicket>();
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const [{ data: tRows }, { data: qRows }] = await Promise.all([
        sb
          .from("findine_admin_support_tickets")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(300),
        sb
          .from("findine_queries")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200),
      ]);
      if (Array.isArray(qRows)) {
        for (const r of qRows) {
          const t = queryToTicket(r as SupportQuery);
          byId.set(t.id, t);
        }
      }
      if (Array.isArray(tRows)) {
        for (const r of tRows) {
          const t = r as SupportTicket;
          byId.set(t.id, {
            ...t,
            internal_notes: Array.isArray(t.internal_notes) ? t.internal_notes : [],
            messages: Array.isArray(t.messages) ? t.messages : [],
          });
        }
      }
    } catch {
      // fallback to local
    }
  }

  for (const q of readJson<SupportQuery[]>(QUERIES_FILE, [])) {
    if (q?.id && !byId.has(q.id)) {
      byId.set(q.id, queryToTicket(q));
    }
  }
  for (const t of readJson<SupportTicket[]>(TICKETS_FILE, [])) {
    if (t?.id) {
      byId.set(t.id, {
        ...t,
        internal_notes: Array.isArray(t.internal_notes) ? t.internal_notes : [],
        messages: Array.isArray(t.messages) ? t.messages : [],
      });
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
  );
}

export async function upsertSupportTicketDb(
  ticket: SupportTicket
): Promise<SupportTicket> {
  const nextRec: SupportTicket = {
    ...ticket,
    updated_at: new Date().toISOString(),
  };
  const list = readJson<SupportTicket[]>(TICKETS_FILE, []);
  const idx = list.findIndex((t) => t.id === nextRec.id);
  writeJson(
    TICKETS_FILE,
    idx >= 0 ? list.map((t, i) => (i === idx ? nextRec : t)) : [nextRec, ...list]
  );

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb
        .from("findine_admin_support_tickets")
        .upsert(nextRec, { onConflict: "id" });
    } catch {
      // ignore
    }
  }
  return nextRec;
}

// ---------- Feature Usage Events ----------
export async function recordFeatureEvent(
  input: Omit<FeatureEventRecord, "id" | "created_at">
): Promise<void> {
  const rec: FeatureEventRecord = {
    ...input,
    id: `fev-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    created_at: new Date().toISOString(),
  };
  const prev = readJson<FeatureEventRecord[]>(FEATURE_FILE, []);
  writeJson(FEATURE_FILE, [rec, ...prev].slice(0, 1500));

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("findine_admin_feature_events").insert(rec);
    } catch {
      // ignore
    }
  }
}

export async function listFeatureEventsDb(
  limit = 1000
): Promise<FeatureEventRecord[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_feature_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (Array.isArray(data) && data.length > 0) {
        return data as FeatureEventRecord[];
      }
    } catch {
      // fallback
    }
  }
  return readJson<FeatureEventRecord[]>(FEATURE_FILE, []).slice(0, limit);
}

// ---------- Live SMS Logs ----------
export async function recordSmsLog(
  input: Omit<SmsLogRecord, "id" | "created_at">
): Promise<void> {
  const rec: SmsLogRecord = {
    ...input,
    id: `sms-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    created_at: new Date().toISOString(),
  };
  const prev = readJson<SmsLogRecord[]>(SMS_LOG_FILE, []);
  writeJson(SMS_LOG_FILE, [rec, ...prev].slice(0, 1000));

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("findine_admin_sms_logs").insert(rec);
    } catch {
      // ignore
    }
  }
}

export async function listSmsLogsDb(limit = 400): Promise<SmsLogRecord[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_sms_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (Array.isArray(data) && data.length > 0) {
        return data as SmsLogRecord[];
      }
    } catch {
      // fallback
    }
  }
  return readJson<SmsLogRecord[]>(SMS_LOG_FILE, []).slice(0, limit);
}

// ---------- System Health & Security Events ----------
export async function recordSystemEvent(
  input: Omit<SystemEventRecord, "id" | "created_at" | "resolved"> & {
    resolved?: boolean;
  }
): Promise<void> {
  const rec: SystemEventRecord = {
    ...input,
    id: `sys-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    resolved: Boolean(input.resolved),
    created_at: new Date().toISOString(),
  };
  const prev = readJson<SystemEventRecord[]>(SYS_EVENT_FILE, []);
  writeJson(SYS_EVENT_FILE, [rec, ...prev].slice(0, 1000));

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("findine_admin_system_events").insert(rec);
    } catch {
      // ignore
    }
  }
}

export async function listSystemEventsDb(
  limit = 400
): Promise<SystemEventRecord[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_system_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (Array.isArray(data) && data.length > 0) {
        return data as SystemEventRecord[];
      }
    } catch {
      // fallback
    }
  }
  return readJson<SystemEventRecord[]>(SYS_EVENT_FILE, []).slice(0, limit);
}

export async function resolveSystemEventDb(id: string): Promise<boolean> {
  const list = readJson<SystemEventRecord[]>(SYS_EVENT_FILE, []);
  const next = list.map((e) => (e.id === id ? { ...e, resolved: true } : e));
  writeJson(SYS_EVENT_FILE, next);
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb
        .from("findine_admin_system_events")
        .update({ resolved: true })
        .eq("id", id);
    } catch {
      // ignore
    }
  }
  return true;
}

// ---------- Marketing Campaigns ----------
export async function listCampaignsDb(): Promise<MarketingCampaign[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_campaigns")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (Array.isArray(data) && data.length > 0) {
        return data.map((c) => ({
          ...(c as MarketingCampaign),
          spend_inr: Number(c.spend_inr || 0),
        }));
      }
    } catch {
      // fallback
    }
  }
  return readJson<MarketingCampaign[]>(CAMPAIGN_FILE, []);
}

export async function upsertCampaignDb(
  campaign: MarketingCampaign
): Promise<MarketingCampaign> {
  const nextRec = { ...campaign, updated_at: new Date().toISOString() };
  const list = readJson<MarketingCampaign[]>(CAMPAIGN_FILE, []);
  const idx = list.findIndex((c) => c.id === nextRec.id);
  writeJson(
    CAMPAIGN_FILE,
    idx >= 0 ? list.map((c, i) => (i === idx ? nextRec : c)) : [nextRec, ...list]
  );
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb
        .from("findine_admin_campaigns")
        .upsert(nextRec, { onConflict: "id" });
    } catch {
      // ignore
    }
  }
  return nextRec;
}

// ---------- Admin Notifications ----------
export async function listAdminNotificationsDb(
  limit = 200
): Promise<AdminNotificationRecord[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (Array.isArray(data) && data.length > 0) {
        return data as AdminNotificationRecord[];
      }
    } catch {
      // fallback
    }
  }
  return readJson<AdminNotificationRecord[]>(NOTIF_FILE, []).slice(0, limit);
}

export async function createAdminNotificationDb(
  input: Omit<AdminNotificationRecord, "id" | "created_at" | "is_read">
): Promise<AdminNotificationRecord> {
  const rec: AdminNotificationRecord = {
    ...input,
    id: `anot-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    is_read: false,
    created_at: new Date().toISOString(),
  };
  const prev = readJson<AdminNotificationRecord[]>(NOTIF_FILE, []);
  writeJson(NOTIF_FILE, [rec, ...prev].slice(0, 300));
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("findine_admin_notifications").insert(rec);
    } catch {
      // ignore
    }
  }
  return rec;
}

export async function markAllAdminNotificationsReadDb(): Promise<void> {
  const list = readJson<AdminNotificationRecord[]>(NOTIF_FILE, []);
  writeJson(
    NOTIF_FILE,
    list.map((n) => ({ ...n, is_read: true }))
  );
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb
        .from("findine_admin_notifications")
        .update({ is_read: true })
        .eq("is_read", false);
    } catch {
      // ignore
    }
  }
}

export async function markAdminNotificationReadDb(id: string): Promise<void> {
  const list = readJson<AdminNotificationRecord[]>(NOTIF_FILE, []);
  writeJson(
    NOTIF_FILE,
    list.map((n) => (n.id === id ? { ...n, is_read: true } : n))
  );
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb
        .from("findine_admin_notifications")
        .update({ is_read: true })
        .eq("id", id);
    } catch {
      // ignore
    }
  }
}
