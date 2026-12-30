import fs from "fs";
import path from "path";
import os from "os";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  getCached,
  invalidateCache,
  setCached,
  singleFlight,
} from "@/lib/fastCache";

export interface AdminTenantRecord {
  id: string;
  tenant_code: string;
  restaurant_name: string;
  owner_name: string;
  email: string;
  phone?: string;
  city?: string;
  state_name?: string;
  account_status?: string;
  is_verified?: boolean;
  verified_at?: string;
  suspended_reason?: string;
  acquisition_channel?: string;
  referral_code?: string;
  plan_rate_inr?: number;
  is_demo?: boolean;
  blocked: boolean;
  blocked_at?: string;
  total_orders: number;
  settled_income: number;
  pending_payment: number;
  created_at: string;
  last_active_at: string;
}

const TENANTS_FILE = path.join(os.tmpdir(), "findine_admin_tenants.json");
const TENANT_CACHE_TTL_MS = 15_000;
const TENANT_LIST_CACHE_TTL_MS = 5_000;

const SEED_TENANTS: AdminTenantRecord[] = [];

export function readAdminTenants(): AdminTenantRecord[] {
  try {
    if (fs.existsSync(TENANTS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TENANTS_FILE, "utf8"));
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return SEED_TENANTS;
}

export function writeAdminTenants(items: AdminTenantRecord[]) {
  try {
    fs.writeFileSync(TENANTS_FILE, JSON.stringify(items, null, 2), "utf8");
  } catch {
    // ignore
  }
}

export function upsertAdminTenant(
  patch: Partial<AdminTenantRecord> & { email: string }
): AdminTenantRecord {
  const items = readAdminTenants();
  const cleanEmail = patch.email.trim().toLowerCase();
  const existingIdx = items.findIndex(
    (t) =>
      t.email.toLowerCase() === cleanEmail ||
      (patch.tenant_code &&
        t.tenant_code.toUpperCase() === patch.tenant_code.toUpperCase())
  );
  const now = new Date().toISOString();

  if (existingIdx >= 0) {
    const updated: AdminTenantRecord = {
      ...items[existingIdx],
      ...patch,
      email: cleanEmail,
      last_active_at: now,
    };
    items[existingIdx] = updated;
    writeAdminTenants(items);
    return updated;
  }

  const created: AdminTenantRecord = {
    id: patch.id || `org-${Date.now()}`,
    tenant_code:
      patch.tenant_code || `FN-${Math.floor(100000 + Math.random() * 900000)}`,
    restaurant_name: patch.restaurant_name || "New Restaurant",
    owner_name: patch.owner_name || "Owner",
    email: cleanEmail,
    phone: patch.phone || "",
    city: patch.city || "",
    blocked: false,
    total_orders: patch.total_orders ?? 0,
    settled_income: patch.settled_income ?? 0,
    pending_payment: patch.pending_payment ?? 0,
    created_at: now,
    last_active_at: now,
  };
  const next = [created, ...items];
  writeAdminTenants(next);
  return created;
}

export async function findAdminTenantDb(params: {
  email?: string;
  tenant_code?: string;
  id?: string;
}): Promise<AdminTenantRecord | null> {
  const cleanEmail = params.email?.trim().toLowerCase() || "";
  const cleanCode = params.tenant_code?.trim().toUpperCase() || "";
  const cleanId = params.id?.trim() || "";
  if (!cleanEmail && !cleanCode && !cleanId) return null;

  const cacheKey = `admin-tenant:${cleanId}:${cleanCode}:${cleanEmail}`;
  const hit = getCached<AdminTenantRecord | null>(cacheKey);
  if (hit) return hit.value;

  return singleFlight(`sf:${cacheKey}`, async () => {
    const sb = getSupabaseAdmin();
    let found: AdminTenantRecord | null = null;

    if (sb) {
      try {
        if (cleanId) {
          const { data } = await sb
            .from("findine_admin_tenants")
            .select("*")
            .eq("id", cleanId)
            .limit(1)
            .maybeSingle();
          if (data) found = data as AdminTenantRecord;
        }
        if (!found && cleanCode && cleanCode !== "FN-000000") {
          const { data } = await sb
            .from("findine_admin_tenants")
            .select("*")
            .eq("tenant_code", cleanCode)
            .limit(1)
            .maybeSingle();
          if (data) found = data as AdminTenantRecord;
        }
        if (!found && cleanEmail) {
          const { data } = await sb
            .from("findine_admin_tenants")
            .select("*")
            .eq("email", cleanEmail)
            .limit(1)
            .maybeSingle();
          if (data) found = data as AdminTenantRecord;
        }
      } catch {
        // fallback to local file
      }
    }

    if (!found) {
      const local = readAdminTenants();
      found =
        local.find(
          (t) =>
            (cleanId && t.id === cleanId) ||
            (cleanCode && t.tenant_code.toUpperCase() === cleanCode) ||
            (cleanEmail && t.email.toLowerCase() === cleanEmail)
        ) || null;
    }

    setCached(cacheKey, found, TENANT_CACHE_TTL_MS);
    return found;
  });
}

export async function listAdminTenantsDb(): Promise<AdminTenantRecord[]> {
  const hit = getCached<AdminTenantRecord[]>("admin-tenants:list");
  if (hit) return hit.value;

  return singleFlight("sf:admin-tenants:list", async () => {
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        const { data } = await sb.from("findine_admin_tenants").select("*");
        if (Array.isArray(data) && data.length > 0) {
          const typed = data as AdminTenantRecord[];
          setCached("admin-tenants:list", typed, TENANT_LIST_CACHE_TTL_MS);
          return typed;
        }
      } catch {
        // fallback
      }
    }
    const local = readAdminTenants();
    setCached("admin-tenants:list", local, TENANT_LIST_CACHE_TTL_MS);
    return local;
  });
}

export async function upsertAdminTenantDb(
  patch: Partial<AdminTenantRecord> & { email: string }
): Promise<AdminTenantRecord> {
  const sb = getSupabaseAdmin();
  const cleanEmail = patch.email.trim().toLowerCase();
  const cleanCode = patch.tenant_code?.trim().toUpperCase();

  invalidateCache("admin-tenant", true);

  const existingFromDb = await findAdminTenantDb({
    id: patch.id,
    tenant_code: cleanCode,
    email: cleanEmail,
  });

  const mergedPatch: Partial<AdminTenantRecord> & { email: string } = existingFromDb
    ? {
        ...existingFromDb,
        ...patch,
        id: existingFromDb.id,
        tenant_code: cleanCode || existingFromDb.tenant_code,
        owner_name: patch.owner_name || existingFromDb.owner_name,
        blocked: patch.blocked !== undefined ? patch.blocked : existingFromDb.blocked,
        blocked_at:
          patch.blocked !== undefined
            ? patch.blocked
              ? new Date().toISOString()
              : undefined
            : existingFromDb.blocked_at,
        created_at: existingFromDb.created_at,
      }
    : {
        ...patch,
        ...(cleanCode ? { tenant_code: cleanCode } : {}),
      };

  const rec = upsertAdminTenant(mergedPatch);
  if (sb) {
    try {
      await sb.from("findine_admin_tenants").upsert(rec, { onConflict: "id" });
    } catch {
      // ignore
    }
  }
  invalidateCache("admin-tenant", true);
  return rec;
}

export async function writeAdminTenantsDb(items: AdminTenantRecord[]): Promise<void> {
  writeAdminTenants(items);
  invalidateCache("admin-tenant", true);
  const sb = getSupabaseAdmin();
  if (sb && items.length > 0) {
    try {
      await sb.from("findine_admin_tenants").upsert(items, { onConflict: "id" });
    } catch {
      // ignore
    }
  }
}
