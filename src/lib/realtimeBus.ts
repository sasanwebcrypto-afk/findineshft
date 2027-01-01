import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type {
  RealtimeChannelScope,
  RealtimeDomainEvent,
  RealtimeEventType,
} from "@/lib/realtimeTypes";

const DEFAULT_EVENTS_FILE = path.join(os.tmpdir(), "findine_realtime_events.json");
const MAX_LOCAL_EVENTS = 800;

export type RealtimeListenerFn = (event: RealtimeDomainEvent) => void;

const globalBus = globalThis as unknown as {
  __findineRealtimeListeners?: Set<RealtimeListenerFn>;
  __findineRealtimeMonotonicVersion?: number;
};

function getListeners(): Set<RealtimeListenerFn> {
  if (!globalBus.__findineRealtimeListeners) {
    globalBus.__findineRealtimeListeners = new Set();
  }
  return globalBus.__findineRealtimeListeners;
}

function getEventsFile(): string {
  return process.env.FINDINE_REALTIME_EVENTS_FILE?.trim() || DEFAULT_EVENTS_FILE;
}

function getRealtimeSecret(): string {
  return (
    process.env.FINDINE_REALTIME_SECRET ||
    process.env.FINDINE_SESSION_SECRET ||
    process.env.FINDINE_ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    (process.env.NODE_ENV !== "production"
      ? "findine-dev-realtime-secret"
      : "findine-rt-hmac")
  );
}

function normCode(code?: string | null): string {
  return String(code || "").trim().toUpperCase();
}

export function deriveRealtimeTopic(
  scope: RealtimeChannelScope,
  tenantCode?: string | null,
  extra?: string | null
): string {
  const tc = normCode(tenantCode) || "GLOBAL";
  const sub = String(extra || "").trim() || "*";
  const digest = crypto
    .createHmac("sha256", getRealtimeSecret())
    .update(`${scope}:${tc}:${sub}`)
    .digest("hex")
    .slice(0, 28);
  return `rt_${scope}_${digest}`;
}

function nextMonotonicVersion(): number {
  const nowMicro = Date.now() * 1000;
  const prev = globalBus.__findineRealtimeMonotonicVersion || 0;
  const next = nowMicro > prev ? nowMicro : prev + 1;
  globalBus.__findineRealtimeMonotonicVersion = next;
  return next;
}

function readLocalEvents(): RealtimeDomainEvent[] {
  const file = getEventsFile();
  try {
    if (fs.existsSync(/*turbopackIgnore: true*/ file)) {
      const parsed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8"));
      return Array.isArray(parsed) ? (parsed as RealtimeDomainEvent[]) : [];
    }
  } catch {
    // ignore
  }
  return [];
}

function writeLocalEvents(list: RealtimeDomainEvent[]): void {
  try {
    fs.writeFileSync(getEventsFile(), JSON.stringify(list.slice(0, MAX_LOCAL_EVENTS)), "utf8");
  } catch {
    // ignore read-only fs errors
  }
}

export async function publishRealtimeEvent(input: {
  scope: RealtimeChannelScope;
  eventType: RealtimeEventType;
  tenantCode?: string | null;
  outletId?: string | null;
  entityId?: string | null;
  payload?: Record<string, unknown>;
  topicExtra?: string | null;
  eventId?: string;
}): Promise<RealtimeDomainEvent> {
  const tc = input.tenantCode ? normCode(input.tenantCode) : undefined;
  const extra =
    input.topicExtra !== undefined
      ? input.topicExtra
      : input.scope === "branch" || input.scope === "qr_menu"
      ? input.outletId || "*"
      : "*";
  const topicTenant = input.scope === "admin" ? "GLOBAL" : tc || "GLOBAL";
  const channelTopic = deriveRealtimeTopic(input.scope, topicTenant, extra);
  const version = nextMonotonicVersion();
  const ev: RealtimeDomainEvent = {
    event_id: input.eventId || `rt_${version}_${crypto.randomBytes(3).toString("hex")}`,
    version,
    channel_topic: channelTopic,
    channel_scope: input.scope,
    tenant_code: tc,
    outlet_id: input.outletId || undefined,
    entity_id: input.entityId || undefined,
    event_type: input.eventType,
    timestamp: new Date().toISOString(),
    payload: input.payload || {},
  };

  const existing = readLocalEvents();
  if (!existing.some((e) => e.event_id === ev.event_id)) {
    writeLocalEvents([ev, ...existing].slice(0, MAX_LOCAL_EVENTS));
  }

  for (const listener of getListeners()) {
    try {
      listener(ev);
    } catch {
      // keep resilient
    }
  }

  const sb = getSupabaseAdmin();
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (sb) {
    Promise.resolve(
      sb.from("realtime_events").upsert(
        {
          event_id: ev.event_id,
          channel_topic: ev.channel_topic,
          channel_scope: ev.channel_scope,
          tenant_code: ev.tenant_code || null,
          outlet_id: ev.outlet_id || null,
          entity_id: ev.entity_id || null,
          event_type: ev.event_type,
          version: ev.version,
          payload: ev.payload,
          created_at: ev.timestamp,
        },
        { onConflict: "event_id", ignoreDuplicates: true }
      )
    ).catch(() => {});
  }

  if (sbUrl && sbServiceKey) {
    fetch(`${sbUrl.replace(/\/$/, "")}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        apikey: sbServiceKey,
        Authorization: `Bearer ${sbServiceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            topic: channelTopic,
            event: "findine_event",
            payload: ev,
          },
        ],
      }),
    }).catch(() => {});
  }

  return ev;
}

export async function emitWorkspaceDomainMutation(params: {
  tenantCode: string;
  outletId?: string | null;
  tableId?: string | null;
  entityId?: string | null;
  eventType: RealtimeEventType;
  payload?: Record<string, unknown>;
  publicQrPayload?: Record<string, unknown> | null;
  includeAdmin?: boolean;
}) {
  const code = normCode(params.tenantCode);
  if (!code || code === "FN-000000") return;

  const jobs: Promise<unknown>[] = [
    publishRealtimeEvent({
      scope: "tenant",
      eventType: params.eventType,
      tenantCode: code,
      outletId: params.outletId,
      entityId: params.entityId,
      payload: params.payload,
    }),
  ];

  if (params.outletId) {
    jobs.push(
      publishRealtimeEvent({
        scope: "branch",
        eventType: params.eventType,
        tenantCode: code,
        outletId: params.outletId,
        entityId: params.entityId,
        payload: params.payload,
        topicExtra: params.outletId,
      })
    );
  }

  if (params.publicQrPayload) {
    const isMenuEvt =
      params.eventType === "menu_updated" ||
      params.eventType === "product_updated" ||
      params.eventType === "stock_updated" ||
      params.eventType === "inventory_updated" ||
      params.eventType === "coupon_updated";

    if (isMenuEvt) {
      jobs.push(
        publishRealtimeEvent({
          scope: "qr_menu",
          eventType: params.eventType,
          tenantCode: code,
          outletId: params.outletId,
          entityId: params.entityId,
          payload: params.publicQrPayload,
          topicExtra: params.outletId || "*",
        })
      );
      if (params.outletId) {
        jobs.push(
          publishRealtimeEvent({
            scope: "qr_menu",
            eventType: params.eventType,
            tenantCode: code,
            outletId: params.outletId,
            entityId: params.entityId,
            payload: params.publicQrPayload,
            topicExtra: "*",
          })
        );
      }
    }

    if (
      params.eventType === "order_created" ||
      params.eventType === "order_status_changed" ||
      params.eventType === "order_completed" ||
      params.eventType === "order_cancelled" ||
      params.eventType === "order_updated" ||
      params.eventType === "payment_confirmed" ||
      params.eventType === "payment_failed" ||
      params.eventType === "table_updated"
    ) {
      if (params.tableId) {
        jobs.push(
          publishRealtimeEvent({
            scope: "qr_order",
            eventType: params.eventType,
            tenantCode: code,
            outletId: params.outletId,
            entityId: params.entityId,
            payload: params.publicQrPayload,
            topicExtra: params.tableId,
          })
        );
      }
      jobs.push(
        publishRealtimeEvent({
          scope: "qr_order",
          eventType: params.eventType,
          tenantCode: code,
          outletId: params.outletId,
          entityId: params.entityId,
          payload: params.publicQrPayload,
          topicExtra: "*",
        })
      );
    }
  }

  if (params.includeAdmin !== false) {
    jobs.push(
      publishRealtimeEvent({
        scope: "admin",
        eventType: "admin_overview_dirty",
        tenantCode: code,
        outletId: params.outletId,
        entityId: params.entityId,
        payload: {
          source_event: params.eventType,
          tenant_code: code,
          entity_id: params.entityId || null,
        },
        topicExtra: "*",
      })
    );
  }

  await Promise.allSettled(jobs);
}

/**
 * Compares previous vs next workspace blob on POST /api/tenant-state and emits
 * scoped real-time events cleanly for orders, KOT, menu/prices/stock, tables, coupons, and customers.
 */
export async function emitTenantStateDiffEvents(
  tenantCode: string,
  prev: Record<string, unknown> | null,
  next: Record<string, unknown>
) {
  const code = normCode(tenantCode);
  if (!code || code === "FN-000000") return;

  const prevOrders = new Map(
    (Array.isArray(prev?.orders) ? (prev!.orders as Record<string, unknown>[]) : []).map((o) => [
      String(o?.id || ""),
      o,
    ])
  );
  const nextOrders = Array.isArray(next?.orders) ? (next.orders as Record<string, unknown>[]) : [];

  for (const ord of nextOrders.slice(0, 60)) {
    const oid = String(ord?.id || "");
    if (!oid) continue;
    const old = prevOrders.get(oid);
    if (!old) {
      await emitWorkspaceDomainMutation({
        tenantCode: code,
        outletId: ord.outlet_id ? String(ord.outlet_id) : undefined,
        tableId: ord.table_id ? String(ord.table_id) : undefined,
        entityId: oid,
        eventType: "order_created",
        payload: {
          order_id: oid,
          order_number: ord.order_number,
          status: ord.status,
          source: ord.source,
          total_amount: ord.total_amount,
        },
        publicQrPayload: {
          order_id: oid,
          status: ord.status,
          table_id: ord.table_id || null,
        },
      });
    } else if (old.status !== ord.status || old.payment_status !== ord.payment_status) {
      const evtType: RealtimeEventType =
        ord.status === "completed"
          ? "order_completed"
          : ord.status === "cancelled"
          ? "order_cancelled"
          : old.payment_status !== ord.payment_status && ord.payment_status === "paid"
          ? "payment_confirmed"
          : "order_status_changed";
      await emitWorkspaceDomainMutation({
        tenantCode: code,
        outletId: ord.outlet_id ? String(ord.outlet_id) : undefined,
        tableId: ord.table_id ? String(ord.table_id) : undefined,
        entityId: oid,
        eventType: evtType,
        payload: {
          order_id: oid,
          order_number: ord.order_number,
          status: ord.status,
          payment_status: ord.payment_status,
        },
        publicQrPayload: {
          order_id: oid,
          status: ord.status,
          payment_status: ord.payment_status,
          table_id: ord.table_id || null,
        },
      });
    }
  }

  // Menu / Product / Price / Availability / Category / Growth Studio changes
  const prevMenu = Array.isArray(prev?.menuItems) ? (prev!.menuItems as Record<string, unknown>[]) : [];
  const nextMenu = Array.isArray(next?.menuItems) ? (next.menuItems as Record<string, unknown>[]) : [];
  const prevMenuSig = JSON.stringify(prevMenu.map((m) => [m.id, m.name, m.price, m.is_available, m.category_id, m.image_url, m.description]));
  const nextMenuSig = JSON.stringify(nextMenu.map((m) => [m.id, m.name, m.price, m.is_available, m.category_id, m.image_url, m.description]));
  const catChanged = JSON.stringify(prev?.categories || []) !== JSON.stringify(next?.categories || []);
  const couponChanged = JSON.stringify(prev?.coupons || []) !== JSON.stringify(next?.coupons || []);
  const addonChanged = JSON.stringify(prev?.addons || []) !== JSON.stringify(next?.addons || []);
  const growthChanged = JSON.stringify(prev?.growthConfig || null) !== JSON.stringify(next?.growthConfig || null);

  if (prevMenuSig !== nextMenuSig || catChanged || addonChanged || growthChanged) {
    const prevById = new Map(prevMenu.map((m) => [String(m.id || ""), m]));
    const priceChanges: { id: string; name: string; old_price: number; new_price: number }[] = [];
    const unavailableItems: { id: string; name: string }[] = [];

    for (const m of nextMenu) {
      const id = String(m.id || "");
      const old = prevById.get(id);
      if (old) {
        if (Number(old.price) !== Number(m.price)) {
          priceChanges.push({
            id,
            name: String(m.name || "Item"),
            old_price: Number(old.price || 0),
            new_price: Number(m.price || 0),
          });
        }
        if (old.is_available !== false && m.is_available === false) {
          unavailableItems.push({ id, name: String(m.name || "Item") });
        }
      }
    }

    await emitWorkspaceDomainMutation({
      tenantCode: code,
      entityId: "menu",
      eventType: unavailableItems.length > 0 ? "stock_updated" : "menu_updated",
      payload: {
        price_changes: priceChanges,
        unavailable_items: unavailableItems,
      },
      publicQrPayload: {
        price_changes: priceChanges,
        unavailable_items: unavailableItems,
        cat_changed: catChanged,
      },
    });
  }

  if (couponChanged) {
    await emitWorkspaceDomainMutation({
      tenantCode: code,
      entityId: "coupons",
      eventType: "coupon_updated",
      payload: { updated: true },
      publicQrPayload: { coupons_updated: true },
    });
  }

  // Ingredient / Stock changes
  const prevIng = Array.isArray(prev?.ingredients) ? (prev!.ingredients as Record<string, unknown>[]) : [];
  const nextIng = Array.isArray(next?.ingredients) ? (next.ingredients as Record<string, unknown>[]) : [];
  if (
    JSON.stringify(prevIng.map((i) => [i.id, i.current_stock])) !==
    JSON.stringify(nextIng.map((i) => [i.id, i.current_stock]))
  ) {
    await emitWorkspaceDomainMutation({
      tenantCode: code,
      entityId: "inventory",
      eventType: "inventory_updated",
      payload: { count: nextIng.length },
      publicQrPayload: { stock_updated: true },
    });
  }

  // KOT / Table / Customer updates
  if (JSON.stringify(prev?.kots || []) !== JSON.stringify(next?.kots || [])) {
    await emitWorkspaceDomainMutation({
      tenantCode: code,
      entityId: "kots",
      eventType: "kot_updated",
      payload: { count: Array.isArray(next?.kots) ? next.kots.length : 0 },
    });
  }
  if (JSON.stringify(prev?.tables || []) !== JSON.stringify(next?.tables || [])) {
    await emitWorkspaceDomainMutation({
      tenantCode: code,
      entityId: "tables",
      eventType: "table_updated",
      payload: { updated: true },
      publicQrPayload: { table_updated: true },
    });
  }
  if (
    Array.isArray(next?.customers) &&
    (!Array.isArray(prev?.customers) || next.customers.length !== prev.customers.length)
  ) {
    await emitWorkspaceDomainMutation({
      tenantCode: code,
      entityId: "customers",
      eventType: "customer_registered",
      payload: { count: next.customers.length },
    });
  }
}

export function subscribeInProcessRealtime(fn: RealtimeListenerFn): () => void {
  const listeners = getListeners();
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export async function listEventsForTopics(params: {
  topics: string[];
  sinceVersion?: number;
  limit?: number;
}): Promise<{ events: RealtimeDomainEvent[]; latestVersion: number }> {
  const topicSet = new Set(params.topics.filter(Boolean));
  const since = Math.max(0, Number(params.sinceVersion || 0));
  const limit = Math.min(200, Math.max(1, Number(params.limit || 100)));

  if (topicSet.size === 0) {
    return { events: [], latestVersion: since };
  }

  let matched: RealtimeDomainEvent[] = [];
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("realtime_events")
        .select("*")
        .in("channel_topic", Array.from(topicSet))
        .gt("version", since)
        .order("version", { ascending: true })
        .limit(limit);
      if (Array.isArray(data)) {
        matched = data.map((row) => ({
          event_id: String(row.event_id),
          version: Number(row.version),
          channel_topic: String(row.channel_topic),
          channel_scope: row.channel_scope as RealtimeChannelScope,
          tenant_code: row.tenant_code ? String(row.tenant_code) : undefined,
          outlet_id: row.outlet_id ? String(row.outlet_id) : undefined,
          entity_id: row.entity_id ? String(row.entity_id) : undefined,
          event_type: row.event_type as RealtimeEventType,
          timestamp: String(row.created_at),
          payload: (row.payload as Record<string, unknown>) || {},
        }));
      }
    } catch {
      // fallback
    }
  }

  if (matched.length === 0) {
    matched = readLocalEvents()
      .filter((e) => topicSet.has(e.channel_topic) && e.version > since)
      .sort((a, b) => a.version - b.version)
      .slice(0, limit);
  }

  const allLocal = readLocalEvents().filter((e) => topicSet.has(e.channel_topic));
  const localMax = allLocal.reduce((m, e) => Math.max(m, e.version), 0);
  const remoteMax = matched.reduce((m, e) => Math.max(m, e.version), 0);
  const latestVersion = Math.max(
    since,
    localMax,
    remoteMax,
    globalBus.__findineRealtimeMonotonicVersion || 0
  );

  return { events: matched, latestVersion };
}
