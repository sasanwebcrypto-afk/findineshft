import fs from "fs";
import path from "path";
import os from "os";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export interface AdminTenantRecord {
  id: string;
  tenant_code: string;
  restaurant_name: string;
  owner_name: string;
  email: string;
  phone?: string;
  city?: string;
  blocked: boolean;
  blocked_at?: string;
  total_orders: number;
  settled_income: number;
  pending_payment: number;
  created_at: string;
  last_active_at: string;
}

const TENANTS_FILE = path.join(process.cwd(), ".findine-admin-tenants.json");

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
      (patch.tenant_code && t.tenant_code === patch.tenant_code)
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
      patch.tenant_code || `DN-${Math.floor(100000 + Math.random() * 900000)}`,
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

export async function listAdminTenantsDb(): Promise<AdminTenantRecord[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb.from("findine_admin_tenants").select("*");
      if (Array.isArray(data) && data.length > 0) {
        return data as AdminTenantRecord[];
      }
    } catch {
      // fallback
    }
  }
  return readAdminTenants();
}

export async function upsertAdminTenantDb(
  patch: Partial<AdminTenantRecord> & { email: string }
): Promise<AdminTenantRecord> {
  const rec = upsertAdminTenant(patch);
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("findine_admin_tenants").upsert(rec, { onConflict: "id" });
    } catch {
      // ignore
    }
  }
  return rec;
}

export async function writeAdminTenantsDb(items: AdminTenantRecord[]): Promise<void> {
  writeAdminTenants(items);
  const sb = getSupabaseAdmin();
  if (sb && items.length > 0) {
    try {
      await sb.from("findine_admin_tenants").upsert(items, { onConflict: "id" });
    } catch {
      // ignore
    }
  }
}
