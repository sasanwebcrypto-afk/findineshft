import fs from "fs";
import path from "path";
import os from "os";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  computeWeakEtag,
  getCached,
  invalidateCache,
  setCached,
  singleFlight,
  withKeyLock,
} from "@/lib/fastCache";
import {
  appendCustomerToState,
  appendLiveOrderToState,
  LooseKot,
  LooseOrder,
  mergeTenantStateForDashboardWrite,
  mutateTableSessionAction,
  TenantStateBlob,
} from "@/lib/tenantStateMerge";
import type { PaymentMethod, QrFunnelEvent, TableBill, TableSession } from "@/types/dineos";

export const TENANT_STATE_FILE = path.join(
  os.tmpdir(),
  "findine_tenant_states.json"
);

const STATE_CACHE_TTL_MS = 1800;

interface CachedTenantPayload {
  found: boolean;
  state: TenantStateBlob | null;
  updated_at: string;
}

export function normalizeTenantCode(code?: string | null): string {
  return String(code || "").trim().toUpperCase();
}

export function readLocalTenantStates(): Record<string, TenantStateBlob> {
  try {
    if (!fs.existsSync(/*turbopackIgnore: true*/ TENANT_STATE_FILE)) return {};
    const parsed = JSON.parse(
      fs.readFileSync(/*turbopackIgnore: true*/ TENANT_STATE_FILE, "utf8")
    );
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, TenantStateBlob>)
      : {};
  } catch {
    return {};
  }
}

export function writeLocalTenantStates(
  data: Record<string, TenantStateBlob>
): void {
  try {
    fs.writeFileSync(TENANT_STATE_FILE, JSON.stringify(data), "utf8");
  } catch {
    // ignore read-only fs errors
  }
}

async function fetchTenantStateRaw(
  code: string
): Promise<CachedTenantPayload> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_tenant_states")
        .select("state, updated_at")
        .eq("tenant_code", code)
        .maybeSingle();
      if (data?.state && typeof data.state === "object") {
        return {
          found: true,
          state: data.state as TenantStateBlob,
          updated_at: String(data.updated_at || ""),
        };
      }
    } catch {
      // fallback to tmpdir storage
    }
  }

  const allLocal = readLocalTenantStates();
  const localState = allLocal[code];
  if (localState && typeof localState === "object") {
    return {
      found: true,
      state: localState,
      updated_at: new Date().toISOString(),
    };
  }
  return { found: false, state: null, updated_at: "" };
}

export async function getTenantStateCached(tenantCode: string): Promise<{
  found: boolean;
  state: TenantStateBlob | null;
  updated_at: string;
  etag: string;
}> {
  const code = normalizeTenantCode(tenantCode);
  if (!code || code === "FN-000000") {
    return { found: false, state: null, updated_at: "", etag: `W/"empty"` };
  }

  const cacheKey = `tenant-state:${code}`;
  const hit = getCached<CachedTenantPayload>(cacheKey);
  if (hit) {
    return { ...hit.value, etag: hit.etag };
  }

  return singleFlight(`sf:${cacheKey}`, async () => {
    const fresh = await fetchTenantStateRaw(code);
    const etag = computeWeakEtag(
      fresh.found ? fresh.state : { found: false, code }
    );
    if (fresh.found) {
      setCached(cacheKey, fresh, STATE_CACHE_TTL_MS, etag);
    }
    return { ...fresh, etag };
  });
}

async function mutateTenantStateAtomic<T>(
  tenantCode: string,
  mutator: (currentState: TenantStateBlob | null) => {
    nextState: TenantStateBlob;
    meta: T;
  } | null
): Promise<{
  nextState: TenantStateBlob;
  updated_at: string;
  etag: string;
  meta: T;
} | null> {
  const code = normalizeTenantCode(tenantCode);
  if (!code || code === "FN-000000") return null;

  return withKeyLock(`lock:tenant:${code}`, async () => {
    const sb = getSupabaseAdmin();
    const maxAttempts = 5;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      let currentState: TenantStateBlob | null = null;
      let prevUpdatedAt: string | null = null;
      let rowExistsInDb = false;

      if (sb) {
        const { data, error } = await sb
          .from("findine_tenant_states")
          .select("state, updated_at")
          .eq("tenant_code", code)
          .maybeSingle();
        if (!error && data?.state && typeof data.state === "object") {
          rowExistsInDb = true;
          currentState = data.state as TenantStateBlob;
          prevUpdatedAt = data.updated_at ? String(data.updated_at) : null;
        }
      }

      if (!currentState) {
        const allLocal = readLocalTenantStates();
        if (allLocal[code] && typeof allLocal[code] === "object") {
          currentState = allLocal[code];
        }
      }

      const mutation = mutator(currentState);
      if (!mutation) return null;

      const { nextState, meta } = mutation;
      const nextUpdatedAt = new Date().toISOString();

      if (sb) {
        if (rowExistsInDb) {
          let upd = sb
            .from("findine_tenant_states")
            .update({ state: nextState, updated_at: nextUpdatedAt })
            .eq("tenant_code", code);
          upd = prevUpdatedAt
            ? upd.eq("updated_at", prevUpdatedAt)
            : upd.is("updated_at", null);
          const { data: updatedRows, error: updErr } = await upd.select(
            "tenant_code"
          );

          if (updErr) {
            if (attempt === maxAttempts - 1) {
              await sb.from("findine_tenant_states").upsert(
                {
                  tenant_code: code,
                  state: nextState,
                  updated_at: nextUpdatedAt,
                },
                { onConflict: "tenant_code" }
              );
            } else {
              await new Promise((r) =>
                setTimeout(r, 12 + Math.floor(Math.random() * 28))
              );
              continue;
            }
          } else if (!updatedRows || updatedRows.length === 0) {
            if (attempt === maxAttempts - 1) {
              await sb.from("findine_tenant_states").upsert(
                {
                  tenant_code: code,
                  state: nextState,
                  updated_at: nextUpdatedAt,
                },
                { onConflict: "tenant_code" }
              );
            } else {
              await new Promise((r) =>
                setTimeout(r, 12 + Math.floor(Math.random() * 28))
              );
              continue;
            }
          }
        } else {
          const { error: insErr } = await sb
            .from("findine_tenant_states")
            .insert({
              tenant_code: code,
              state: nextState,
              updated_at: nextUpdatedAt,
            });
          if (insErr) {
            if (insErr.code === "23505" && attempt < maxAttempts - 1) {
              await new Promise((r) =>
                setTimeout(r, 12 + Math.floor(Math.random() * 28))
              );
              continue;
            }
            if (attempt === maxAttempts - 1) {
              await sb.from("findine_tenant_states").upsert(
                {
                  tenant_code: code,
                  state: nextState,
                  updated_at: nextUpdatedAt,
                },
                { onConflict: "tenant_code" }
              );
            }
          }
        }
      }

      const allLocal = readLocalTenantStates();
      allLocal[code] = nextState;
      writeLocalTenantStates(allLocal);

      const etag = computeWeakEtag(nextState);
      setCached(
        `tenant-state:${code}`,
        { found: true, state: nextState, updated_at: nextUpdatedAt },
        STATE_CACHE_TTL_MS,
        etag
      );
      invalidateCache("admin-tenants:", true);

      return { nextState, updated_at: nextUpdatedAt, etag, meta };
    }

    return null;
  });
}

export async function saveDashboardTenantStateAtomic(
  tenantCode: string,
  clientState: TenantStateBlob
): Promise<{
  nextState: TenantStateBlob;
  updated_at: string;
  etag: string;
} | null> {
  const res = await mutateTenantStateAtomic(tenantCode, (serverState) => ({
    nextState: mergeTenantStateForDashboardWrite(serverState, clientState),
    meta: true,
  }));
  if (!res) return null;
  return {
    nextState: res.nextState,
    updated_at: res.updated_at,
    etag: res.etag,
  };
}

export async function pushLiveOrderAtomic(
  tenantCode: string,
  order: LooseOrder,
  kot?: LooseKot | null,
  expectedBillId?: string | null
): Promise<{
  nextState: TenantStateBlob;
  updated_at: string;
  etag: string;
  kotNumber: string;
  order: LooseOrder;
  session: TableSession | null;
  bill: TableBill | null;
  duplicate?: boolean;
  error?: string;
} | null> {
  let rejectedError: string | undefined;
  const res = await mutateTenantStateAtomic(tenantCode, (serverState) => {
    if (!serverState) return null;
    const result = appendLiveOrderToState(
      serverState,
      order,
      kot,
      expectedBillId
    );
    if (result.error) {
      rejectedError = result.error;
      return null;
    }
    return {
      nextState: result.nextState,
      meta: {
        kotNumber: result.kotNumber,
        order: result.order,
        session: result.session,
        bill: result.bill,
        duplicate: result.duplicate,
      },
    };
  });
  if (rejectedError) {
    return {
      nextState: {},
      updated_at: "",
      etag: "",
      kotNumber: "",
      order,
      session: null,
      bill: null,
      error: rejectedError,
    };
  }
  if (!res) return null;
  return {
    nextState: res.nextState,
    updated_at: res.updated_at,
    etag: res.etag,
    kotNumber: res.meta.kotNumber,
    order: res.meta.order,
    session: res.meta.session,
    bill: res.meta.bill,
    duplicate: res.meta.duplicate,
  };
}

export async function mutateTableSessionAtomic(
  tenantCode: string,
  action: {
    type: "record_payment" | "close_session" | "transfer_table" | "apply_adjustment";
    bill_id?: string;
    session_id?: string;
    table_id?: string;
    to_table_id?: string;
    amount?: number;
    method?: PaymentMethod;
    reference_no?: string;
    payer_label?: string;
    idempotency_key?: string;
    adjustment_type?: "discount" | "service_charge" | "tip" | "refund";
    reason?: string;
    force_close?: boolean;
    next_table_status?: "available" | "cleaning";
    actor?: string;
  }
): Promise<{
  ok: boolean;
  error?: string;
  nextState?: TenantStateBlob;
  session?: TableSession | null;
  bill?: TableBill | null;
  duplicate?: boolean;
  etag?: string;
}> {
  let errMsg: string | undefined;
  const res = await mutateTenantStateAtomic(tenantCode, (serverState) => {
    if (!serverState) {
      errMsg = "Workspace not found.";
      return null;
    }
    const r = mutateTableSessionAction(serverState, action);
    if (!r.ok) {
      errMsg = r.error;
      return null;
    }
    return {
      nextState: r.nextState,
      meta: { session: r.session, bill: r.bill, duplicate: r.duplicate },
    };
  });
  if (errMsg || !res) {
    return { ok: false, error: errMsg || "Failed to update table session." };
  }
  return {
    ok: true,
    nextState: res.nextState,
    session: res.meta.session,
    bill: res.meta.bill,
    duplicate: res.meta.duplicate,
    etag: res.etag,
  };
}

export async function pushCustomerAtomic(
  tenantCode: string,
  customer: {
    name: string;
    phone: string;
    email?: string;
    tags?: string[];
  }
): Promise<boolean> {
  const res = await mutateTenantStateAtomic(tenantCode, (serverState) => {
    if (!serverState) return null;
    return {
      nextState: appendCustomerToState(serverState, customer),
      meta: true,
    };
  });
  return Boolean(res);
}

export async function appendQrFunnelEventsAtomic(
  tenantCode: string,
  incomingEvents: QrFunnelEvent[]
): Promise<{ ok: boolean; inserted: number }> {
  let inserted = 0;
  const res = await mutateTenantStateAtomic(tenantCode, (serverState) => {
    if (!serverState) return null;
    const prev = Array.isArray(serverState.qrFunnelEvents)
      ? (serverState.qrFunnelEvents as QrFunnelEvent[])
      : [];
    const seen = new Set(prev.map((e) => e.dedup_key));
    const added: QrFunnelEvent[] = [];
    for (const ev of incomingEvents) {
      if (!ev?.dedup_key || seen.has(ev.dedup_key)) continue;
      seen.add(ev.dedup_key);
      added.push(ev);
    }
    inserted = added.length;
    if (added.length === 0) return null;
    return {
      nextState: {
        ...serverState,
        qrFunnelEvents: [...prev, ...added].slice(-2000),
      },
      meta: true,
    };
  });
  return { ok: true, inserted: res ? inserted : 0 };
}
