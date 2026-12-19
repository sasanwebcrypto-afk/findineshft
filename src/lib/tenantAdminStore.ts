import fs from "fs";
import path from "path";
import os from "os";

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

const TENANTS_FILE = path.join(os.tmpdir(), "findine_admin_tenants.json");

const SEED_TENANTS: AdminTenantRecord[] = [
  {
    id: "org-1",
    tenant_code: "DN-104829",
    restaurant_name: "Roast & Ember Bistro",
    owner_name: "Kabir Malhotra",
    email: "owner@roastandember.in",
    phone: "+91 98201 44510",
    city: "Mumbai",
    blocked: false,
    total_orders: 148,
    settled_income: 141,
    pending_payment: 7,
    created_at: "2026-11-12T09:00:00.000Z",
    last_active_at: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
  },
  {
    id: "org-2",
    tenant_code: "DN-209341",
    restaurant_name: "Bean & Brioche Cafe",
    owner_name: "Ananya Kapoor",
    email: "ananya@beanbrioche.in",
    phone: "+91 98112 77320",
    city: "Pune",
    blocked: false,
    total_orders: 312,
    settled_income: 270,
    pending_payment: 42,
    created_at: "2026-11-20T11:30:00.000Z",
    last_active_at: new Date(Date.now() - 1000 * 60 * 48).toISOString(),
  },
  {
    id: "org-3",
    tenant_code: "DN-338105",
    restaurant_name: "Saffron Crust Kitchen",
    owner_name: "Meera Joshi",
    email: "meera@saffroncrust.in",
    phone: "+91 98450 22911",
    city: "Bengaluru",
    blocked: false,
    total_orders: 540,
    settled_income: 540,
    pending_payment: 0,
    created_at: "2026-10-25T14:15:00.000Z",
    last_active_at: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
  },
];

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
