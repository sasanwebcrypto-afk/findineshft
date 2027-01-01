/**
 * Shared Real-Time Domain Types, Exponential Backoff, Deduplication, and Monotonic Version Guards.
 * Zero Node-only imports so both Server Routes and Browser Connection Manager share identical rules.
 */

export type RealtimeChannelScope =
  | "tenant"
  | "branch"
  | "billing"
  | "qr_menu"
  | "qr_order"
  | "admin";

export type RealtimeEventType =
  | "order_created"
  | "order_updated"
  | "order_status_changed"
  | "order_cancelled"
  | "order_completed"
  | "kot_updated"
  | "table_updated"
  | "menu_updated"
  | "product_updated"
  | "stock_updated"
  | "inventory_updated"
  | "customer_registered"
  | "coupon_updated"
  | "payment_confirmed"
  | "payment_failed"
  | "payment_pending"
  | "billing_updated"
  | "invoice_generated"
  | "access_status_changed"
  | "account_blocked"
  | "account_unblocked"
  | "temp_access_updated"
  | "tenant_registered"
  | "admin_activity"
  | "admin_overview_dirty";

export interface RealtimeDomainEvent {
  event_id: string;
  version: number;
  channel_topic: string;
  channel_scope: RealtimeChannelScope;
  tenant_code?: string;
  outlet_id?: string;
  entity_id?: string;
  event_type: RealtimeEventType;
  timestamp: string;
  payload: Record<string, unknown>;
}

export type RealtimeConnectionStatus = "connected" | "reconnecting" | "offline";

export interface RealtimeAuthBootstrap {
  ok: boolean;
  auth_scope: "restaurant" | "admin" | "qr";
  tenant_code?: string;
  outlet_id?: string;
  role?: string;
  topics: {
    topic: string;
    scope: RealtimeChannelScope;
  }[];
  latest_version: number;
  supabase_url: string | null;
  supabase_anon_key: string | null;
  expires_at: string;
}

/**
 * Exponential backoff with deterministic bounded jitter:
 * Attempt 0 -> ~1000ms, 1 -> ~2000ms, 2 -> ~4000ms, ..., capped at 30000ms.
 */
export function computeReconnectDelayMs(attempt: number, jitterSeed = Math.random()): number {
  const safeAttempt = Math.max(0, Math.min(10, Math.floor(attempt)));
  const base = Math.min(30_000, 1000 * Math.pow(2, safeAttempt));
  const jitter = Math.round(base * 0.2 * Math.max(0, Math.min(1, jitterSeed)));
  return Math.min(30_000, base + jitter);
}

/**
 * Stateful deduplication & monotonic out-of-order guard per entity/stream.
 * Prevents duplicate WebSocket/SSE deliveries and stale delayed events from overwriting newer state.
 */
export class RealtimeEventTracker {
  private seenIds: string[] = [];
  private seenSet = new Set<string>();
  private latestVersionByKey = new Map<string, number>();
  private readonly maxSeen: number;

  constructor(maxSeen = 500) {
    this.maxSeen = Math.max(50, maxSeen);
  }

  accept(event: Pick<RealtimeDomainEvent, "event_id" | "version" | "channel_scope" | "entity_id" | "event_type">): {
    accepted: boolean;
    reason?: "duplicate" | "stale_version";
  } {
    const eid = String(event.event_id || "").trim();
    if (!eid) return { accepted: false, reason: "duplicate" };
    if (this.seenSet.has(eid)) {
      return { accepted: false, reason: "duplicate" };
    }

    // Track monotonic version per (scope + entity_id) when entity_id is provided,
    // or per (scope + event_type) for broadcast stream events
    const orderKey = event.entity_id
      ? `${event.channel_scope}:${event.event_type}:${event.entity_id}`
      : `${event.channel_scope}:${event.event_type}`;
    const prevVersion = this.latestVersionByKey.get(orderKey) ?? 0;
    const incomingVer = Number(event.version || 0);

    if (incomingVer > 0 && prevVersion > 0 && incomingVer < prevVersion) {
      return { accepted: false, reason: "stale_version" };
    }

    this.seenSet.add(eid);
    this.seenIds.push(eid);
    while (this.seenIds.length > this.maxSeen) {
      const oldest = this.seenIds.shift();
      if (oldest) this.seenSet.delete(oldest);
    }

    if (incomingVer > prevVersion) {
      this.latestVersionByKey.set(orderKey, incomingVer);
    }
    return { accepted: true };
  }

  getHighestVersion(): number {
    let max = 0;
    for (const v of this.latestVersionByKey.values()) {
      if (v > max) max = v;
    }
    return max;
  }

  resetVersions() {
    this.latestVersionByKey.clear();
  }
}

/**
 * Pure Web Audio chime synthesizer for New Order Kitchen/POS alerts (zero external mp3 asset failures).
 */
export function playNewOrderChime(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [880, 1174.66]; // A5 -> D6 crisp two-tone bell chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.001, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.38);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
    return true;
  } catch {
    return false;
  }
}

/**
 * Pure Web Audio chime + vibration alert for customer QR phone when chef marks order ready/done.
 */
export function playOrderReadyChime(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([180, 90, 220]);
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [587.33, 783.99, 1046.5]; // D5 -> G5 -> C6 uplifting ready chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.13);
      gain.gain.setValueAtTime(0.001, now + idx * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.13 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.13 + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.13);
      osc.stop(now + idx * 0.13 + 0.4);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1000);
    return true;
  } catch {
    return false;
  }
}
