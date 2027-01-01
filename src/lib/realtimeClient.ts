"use client";

import { useEffect, useState } from "react";
import { createClient as createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { SupabaseClient, RealtimeChannel } from "@supabase/supabase-js";
import {
  computeReconnectDelayMs,
  RealtimeEventTracker,
  type RealtimeAuthBootstrap,
  type RealtimeConnectionStatus,
  type RealtimeDomainEvent,
} from "@/lib/realtimeTypes";

export interface RealtimeSubscriptionOptions {
  authScope: "restaurant" | "admin" | "qr";
  tenantCode?: string;
  outletId?: string;
  qrToken?: string;
  onEvent: (event: RealtimeDomainEvent) => void;
  /** Called immediately after subscribing AND after every reconnect/foreground recovery to reconcile missed state */
  onReconcile?: (info: { reason: "init_gap" | "reconnect" | "foreground" | "token_refresh"; events: RealtimeDomainEvent[]; restricted: boolean }) => void;
  onRestricted?: (status: "PAYMENT_DUE" | "ADMIN_BLOCKED" | "SUSPENDED" | "RESTRICTED") => void;
  onStatusChange?: (status: RealtimeConnectionStatus) => void;
}

interface ActiveEntry {
  key: string;
  options: RealtimeSubscriptionOptions;
}

class FindineRealtimeConnectionManager {
  private entries = new Map<string, ActiveEntry>();
  private keyCounts = new Map<string, number>();
  private connections = new Map<
    string,
    {
      status: RealtimeConnectionStatus;
      attempt: number;
      lastVersion: number;
      tracker: RealtimeEventTracker;
      supabase: SupabaseClient | null;
      channels: RealtimeChannel[];
      sse: EventSource | null;
      reconnectTimer: ReturnType<typeof setTimeout> | null;
      tokenRefreshTimer: ReturnType<typeof setTimeout> | null;
      wsConfirmTimer: ReturnType<typeof setTimeout> | null;
      disposed: boolean;
      currentQueryKey: string;
    }
  >();

  private globalStatusListeners = new Set<(st: RealtimeConnectionStatus) => void>();
  private aggregateStatus: RealtimeConnectionStatus = "offline";
  private lifecycleAttached = false;

  private ensureLifecycleListeners() {
    if (this.lifecycleAttached || typeof window === "undefined") return;
    this.lifecycleAttached = true;

    window.addEventListener("online", () => {
      for (const connKey of this.connections.keys()) {
        const c = this.connections.get(connKey);
        if (c && !c.disposed) {
          c.attempt = 0;
          this.connectKey(connKey, "reconnect");
        }
      }
    });

    window.addEventListener("offline", () => {
      for (const connKey of this.connections.keys()) {
        this.teardownTransports(connKey);
        this.setConnStatus(connKey, "offline");
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        for (const connKey of this.connections.keys()) {
          const c = this.connections.get(connKey);
          if (!c || c.disposed) continue;
          if (c.status !== "connected") {
            c.attempt = 0;
            this.connectKey(connKey, "foreground");
          } else {
            void this.reconcileGap(connKey, "foreground");
          }
        }
      }
    });
  }

  private buildQueryKey(opts: RealtimeSubscriptionOptions): string {
    const params = new URLSearchParams();
    params.set("scope", opts.authScope);
    if (opts.tenantCode) params.set("tenant_code", opts.tenantCode.toUpperCase());
    if (opts.outletId) params.set("outlet_id", opts.outletId);
    if (opts.qrToken) params.set("qr_token", opts.qrToken);
    return params.toString();
  }

  private recomputeGlobalStatus() {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      this.aggregateStatus = "offline";
    } else if (this.connections.size === 0) {
      this.aggregateStatus = "connected";
    } else {
      const states = Array.from(this.connections.values()).map((c) => c.status);
      if (states.includes("reconnecting")) this.aggregateStatus = "reconnecting";
      else if (states.every((s) => s === "offline")) this.aggregateStatus = "offline";
      else this.aggregateStatus = "connected";
    }
    for (const fn of this.globalStatusListeners) {
      try {
        fn(this.aggregateStatus);
      } catch {
        // ignore listener failure
      }
    }
  }

  private setConnStatus(connKey: string, status: RealtimeConnectionStatus) {
    const c = this.connections.get(connKey);
    if (!c) return;
    c.status = status;
    for (const entry of this.entries.values()) {
      if (entry.key === connKey) {
        entry.options.onStatusChange?.(status);
      }
    }
    this.recomputeGlobalStatus();
  }

  private dispatchEvent(connKey: string, rawEvent: RealtimeDomainEvent) {
    const c = this.connections.get(connKey);
    if (!c || c.disposed) return;

    const check = c.tracker.accept(rawEvent);
    if (!check.accepted) return;

    if (rawEvent.version > c.lastVersion) {
      c.lastVersion = rawEvent.version;
    }

    for (const entry of this.entries.values()) {
      if (entry.key !== connKey) continue;
      if (
        rawEvent.event_type === "account_blocked" ||
        rawEvent.event_type === "access_status_changed"
      ) {
        const st = String(rawEvent.payload?.effective_status || "").toUpperCase();
        if (st === "PAYMENT_DUE" || st === "ADMIN_BLOCKED" || st === "SUSPENDED") {
          entry.options.onRestricted?.(st);
        }
      }
      entry.options.onEvent(rawEvent);
    }

    // Automatically upgrade or downgrade active channel set when account entitlement unlocks or restricts
    if (
      rawEvent.channel_scope === "billing" &&
      ((rawEvent.event_type === "payment_confirmed" && rawEvent.payload?.unlocked) ||
        rawEvent.event_type === "account_unblocked" ||
        rawEvent.event_type === "temp_access_updated" ||
        rawEvent.event_type === "account_blocked")
    ) {
      setTimeout(() => {
        const latest = this.connections.get(connKey);
        if (latest && !latest.disposed) {
          latest.attempt = 0;
          void this.connectKey(connKey, "reconnect");
        }
      }, 150);
    }
  }

  private notifyReconcile(
    connKey: string,
    reason: "init_gap" | "reconnect" | "foreground" | "token_refresh",
    events: RealtimeDomainEvent[],
    restricted: boolean
  ) {
    for (const entry of this.entries.values()) {
      if (entry.key === connKey) {
        entry.options.onReconcile?.({ reason, events, restricted });
      }
    }
  }

  private async reconcileGap(
    connKey: string,
    reason: "init_gap" | "reconnect" | "foreground" | "token_refresh"
  ) {
    const c = this.connections.get(connKey);
    if (!c || c.disposed) return;
    try {
      const qs = c.currentQueryKey
        ? `${c.currentQueryKey}&since_version=${encodeURIComponent(String(c.lastVersion))}`
        : `since_version=${encodeURIComponent(String(c.lastVersion))}`;
      const res = await fetch(`/api/realtime/sync?${qs}`, { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        for (const entry of this.entries.values()) {
          if (entry.key === connKey) entry.options.onRestricted?.("RESTRICTED");
        }
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.ok) return;

      const acceptedEvents: RealtimeDomainEvent[] = [];
      if (Array.isArray(data.events)) {
        for (const ev of data.events as RealtimeDomainEvent[]) {
          const chk = c.tracker.accept(ev);
          if (chk.accepted) {
            acceptedEvents.push(ev);
            this.dispatchReconciledEvent(connKey, ev);
          }
        }
      }
      if (typeof data.latest_version === "number" && data.latest_version > c.lastVersion) {
        c.lastVersion = data.latest_version;
      }
      this.notifyReconcile(connKey, reason, acceptedEvents, Boolean(data.restricted));
    } catch {
      // Transient sync failure will retry on next reconnect/wake
    }
  }

  private dispatchReconciledEvent(connKey: string, ev: RealtimeDomainEvent) {
    if (ev.version > (this.connections.get(connKey)?.lastVersion || 0)) {
      const c = this.connections.get(connKey);
      if (c) c.lastVersion = ev.version;
    }
    for (const entry of this.entries.values()) {
      if (entry.key === connKey) {
        entry.options.onEvent(ev);
      }
    }
  }

  private teardownTransports(connKey: string) {
    const c = this.connections.get(connKey);
    if (!c) return;
    if (c.reconnectTimer) {
      clearTimeout(c.reconnectTimer);
      c.reconnectTimer = null;
    }
    if (c.tokenRefreshTimer) {
      clearTimeout(c.tokenRefreshTimer);
      c.tokenRefreshTimer = null;
    }
    if (c.wsConfirmTimer) {
      clearTimeout(c.wsConfirmTimer);
      c.wsConfirmTimer = null;
    }
    if (c.sse) {
      try {
        c.sse.close();
      } catch {
        // ignore
      }
      c.sse = null;
    }
    if (c.supabase && c.channels.length > 0) {
      for (const ch of c.channels) {
        try {
          c.supabase.removeChannel(ch);
        } catch {
          // ignore
        }
      }
      c.channels = [];
    }
  }

  private scheduleReconnect(connKey: string) {
    const c = this.connections.get(connKey);
    if (!c || c.disposed) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      this.setConnStatus(connKey, "offline");
      return;
    }
    if (c.reconnectTimer) return;
    this.setConnStatus(connKey, "reconnecting");
    const delay = computeReconnectDelayMs(c.attempt);
    c.attempt += 1;
    c.reconnectTimer = setTimeout(() => {
      const cur = this.connections.get(connKey);
      if (!cur || cur.disposed) return;
      cur.reconnectTimer = null;
      this.connectKey(connKey, "reconnect");
    }, delay);
  }

  private openSseFallback(connKey: string, isReconnect: boolean, gapReason: "init_gap" | "reconnect" | "foreground" | "token_refresh") {
    const c = this.connections.get(connKey);
    if (!c || c.disposed || typeof EventSource === "undefined") return;
    if (c.sse) return;

    const url = `/api/realtime/stream?${c.currentQueryKey}&since_version=${encodeURIComponent(
      String(c.lastVersion)
    )}`;
    const es = new EventSource(url);
    c.sse = es;

    es.addEventListener("connected", () => {
      const cur = this.connections.get(connKey);
      if (!cur || cur.disposed) return;
      cur.attempt = 0;
      this.setConnStatus(connKey, "connected");
      void this.reconcileGap(connKey, isReconnect ? gapReason : "init_gap");
    });

    es.addEventListener("findine_event", (msg) => {
      try {
        const parsed = JSON.parse((msg as MessageEvent).data) as RealtimeDomainEvent;
        this.dispatchEvent(connKey, parsed);
      } catch {
        // ignore malformed event payload
      }
    });

    es.onerror = () => {
      const cur = this.connections.get(connKey);
      if (!cur || cur.disposed) return;
      if (cur.sse) {
        try {
          cur.sse.close();
        } catch {
          // ignore
        }
        cur.sse = null;
      }
      this.scheduleReconnect(connKey);
    };
  }

  private async connectKey(
    connKey: string,
    reason: "init_gap" | "reconnect" | "foreground" | "token_refresh"
  ) {
    const c = this.connections.get(connKey);
    if (!c || c.disposed) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      this.setConnStatus(connKey, "offline");
      return;
    }

    this.teardownTransports(connKey);
    this.setConnStatus(connKey, "reconnecting");

    try {
      const authRes = await fetch(`/api/realtime/auth?${c.currentQueryKey}`, {
        cache: "no-store",
      });
      if (c.disposed) return;

      if (authRes.status === 401 || authRes.status === 403) {
        for (const entry of this.entries.values()) {
          if (entry.key === connKey) entry.options.onRestricted?.("RESTRICTED");
        }
        this.setConnStatus(connKey, "offline");
        return;
      }
      if (!authRes.ok) {
        this.scheduleReconnect(connKey);
        return;
      }

      const auth = (await authRes.json()) as RealtimeAuthBootstrap & { restricted?: boolean };
      if (!auth?.ok || !Array.isArray(auth.topics) || auth.topics.length === 0) {
        this.scheduleReconnect(connKey);
        return;
      }

      // Schedule proactive token/topic refresh before TTL expiry (50 min)
      const expiresMs = Date.parse(auth.expires_at);
      const refreshInMs = Number.isFinite(expiresMs)
        ? Math.max(60_000, Math.min(50 * 60_000, expiresMs - Date.now() - 120_000))
        : 50 * 60_000;
      c.tokenRefreshTimer = setTimeout(() => {
        if (!c.disposed) {
          this.connectKey(connKey, "token_refresh");
        }
      }, refreshInMs);

      const isReconnect = reason === "reconnect" || reason === "foreground";
      const useSupabaseWs = Boolean(auth.supabase_url && auth.supabase_anon_key);

      if (useSupabaseWs) {
        const sb = c.supabase || createSupabaseBrowserClient();
        if (sb) {
          c.supabase = sb;
          let joinedCount = 0;
          let fallbackTriggered = false;

          // If Supabase WebSocket fails to confirm subscription within 7s (e.g. blocked WS port),
          // fail back cleanly to authenticated SSE without dropping live updates.
          c.wsConfirmTimer = setTimeout(() => {
            if (!c.disposed && joinedCount === 0 && !fallbackTriggered) {
              fallbackTriggered = true;
              this.openSseFallback(connKey, isReconnect, reason);
            }
          }, 7000);

          for (const t of auth.topics) {
            const ch = sb
              .channel(t.topic, { config: { broadcast: { self: false } } })
              .on("broadcast", { event: "findine_event" }, (msg) => {
                const payload = msg?.payload as RealtimeDomainEvent | undefined;
                if (payload?.event_id) {
                  this.dispatchEvent(connKey, payload);
                }
              })
              .subscribe((status) => {
                if (c.disposed) return;
                if (status === "SUBSCRIBED") {
                  joinedCount += 1;
                  if (joinedCount === 1) {
                    if (c.wsConfirmTimer) {
                      clearTimeout(c.wsConfirmTimer);
                      c.wsConfirmTimer = null;
                    }
                    c.attempt = 0;
                    this.setConnStatus(connKey, "connected");
                    void this.reconcileGap(connKey, isReconnect ? reason : "init_gap");
                  }
                } else if (
                  status === "CHANNEL_ERROR" ||
                  status === "TIMED_OUT" ||
                  status === "CLOSED"
                ) {
                  if (!fallbackTriggered && !c.sse) {
                    fallbackTriggered = true;
                    this.openSseFallback(connKey, true, "reconnect");
                  }
                }
              });
            c.channels.push(ch);
          }

          if (c.lastVersion === 0 && auth.latest_version > 0) {
            c.lastVersion = auth.latest_version;
          }
          return;
        }
      }

      // Authenticated SSE primary transport when Supabase WebSocket is not configured
      this.openSseFallback(connKey, isReconnect, reason);
    } catch {
      this.scheduleReconnect(connKey);
    }
  }

  subscribe(options: RealtimeSubscriptionOptions): () => void {
    this.ensureLifecycleListeners();
    const queryKey = this.buildQueryKey(options);
    const subId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    this.entries.set(subId, { key: queryKey, options });
    const prevCount = this.keyCounts.get(queryKey) || 0;
    this.keyCounts.set(queryKey, prevCount + 1);

    if (prevCount === 0) {
      this.connections.set(queryKey, {
        status: "reconnecting",
        attempt: 0,
        lastVersion: 0,
        tracker: new RealtimeEventTracker(600),
        supabase: null,
        channels: [],
        sse: null,
        reconnectTimer: null,
        tokenRefreshTimer: null,
        wsConfirmTimer: null,
        disposed: false,
        currentQueryKey: queryKey,
      });
      void this.connectKey(queryKey, "init_gap");
    } else {
      const existing = this.connections.get(queryKey);
      if (existing) options.onStatusChange?.(existing.status);
    }

    return () => {
      this.entries.delete(subId);
      const curCount = (this.keyCounts.get(queryKey) || 1) - 1;
      if (curCount <= 0) {
        this.keyCounts.delete(queryKey);
        const conn = this.connections.get(queryKey);
        if (conn) {
          conn.disposed = true;
          this.teardownTransports(queryKey);
          this.connections.delete(queryKey);
          this.recomputeGlobalStatus();
        }
      } else {
        this.keyCounts.set(queryKey, curCount);
      }
    };
  }

  getGlobalStatus(): RealtimeConnectionStatus {
    return this.aggregateStatus;
  }

  onGlobalStatus(fn: (status: RealtimeConnectionStatus) => void): () => void {
    this.globalStatusListeners.add(fn);
    fn(this.aggregateStatus);
    return () => {
      this.globalStatusListeners.delete(fn);
    };
  }

  reconnectAll() {
    for (const connKey of this.connections.keys()) {
      const c = this.connections.get(connKey);
      if (c && !c.disposed) {
        c.attempt = 0;
        void this.connectKey(connKey, "reconnect");
      }
    }
  }
}

export const realtimeManager = new FindineRealtimeConnectionManager();

export function useRealtimeStatus(): RealtimeConnectionStatus {
  const [status, setStatus] = useState<RealtimeConnectionStatus>(() =>
    realtimeManager.getGlobalStatus()
  );
  useEffect(() => realtimeManager.onGlobalStatus(setStatus), []);
  return status;
}
