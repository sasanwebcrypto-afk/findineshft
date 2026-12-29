import { NextRequest, NextResponse } from "next/server";
import {
  findAdminTenantDb,
  listAdminTenantsDb,
  upsertAdminTenantDb,
  writeAdminTenantsDb,
} from "@/lib/tenantAdminStore";
import { getAccountDb, listAccountsDb } from "@/lib/authStore";
import { readAllPaymentConfigs } from "@/app/api/payments/config/route";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { readLocalTenantStates } from "@/lib/tenantStateStore";

export async function GET(req: NextRequest) {
  const email = req.nextUrl.searchParams.get("email")?.trim().toLowerCase() || "";
  const code = req.nextUrl.searchParams.get("tenant_code")?.trim().toUpperCase() || "";

  // Fast single-tenant lookup path used by DashboardShell on every page load (zero full-table scans)
  if (email || code) {
    let match = await findAdminTenantDb({ email, tenant_code: code });
    if (!match && email) {
      const acct = await getAccountDb(email);
      if (acct?.verified && acct.tenant_code) {
        match = await upsertAdminTenantDb({
          id: acct.org_id,
          tenant_code: acct.tenant_code,
          restaurant_name: acct.restName,
          owner_name: acct.ownerName,
          email: acct.email,
          phone: acct.phone,
          city: acct.city,
        });
      }
    }
    return NextResponse.json({
      ok: true,
      found: Boolean(match),
      blocked: Boolean(match?.blocked),
      tenant: match || null,
    });
  }

  const [initialTenants, accounts] = await Promise.all([
    listAdminTenantsDb(),
    listAccountsDb(),
  ]);
  let tenants = initialTenants;

  // Ensure all verified accounts appear in Admin
  const verifiedAccounts = accounts.filter((a) => a.verified);
  for (const a of verifiedAccounts) {
    const exists = tenants.some(
      (t) =>
        t.email.toLowerCase() === a.email.toLowerCase() ||
        (a.tenant_code && t.tenant_code.toUpperCase() === a.tenant_code.toUpperCase())
    );
    if (!exists && a.tenant_code) {
      const created = await upsertAdminTenantDb({
        id: a.org_id,
        tenant_code: a.tenant_code,
        restaurant_name: a.restName,
        owner_name: a.ownerName,
        email: a.email,
        phone: a.phone,
        city: a.city,
      });
      tenants = [...tenants, created];
    }
  }

  let statesMap = readLocalTenantStates() as Record<
    string,
    {
      outlets?: unknown[];
      menuItems?: unknown[];
      orders?: unknown[];
      customers?: unknown[];
      tables?: unknown[];
    }
  >;
  let payConfigs = readAllPaymentConfigs();
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const [{ data: stRows }, { data: payRows }] = await Promise.all([
        sb.from("findine_tenant_states").select("tenant_code, state"),
        sb.from("findine_payment_configs").select("*"),
      ]);
      if (Array.isArray(stRows) && stRows.length > 0) {
        const dbStates: typeof statesMap = {};
        for (const r of stRows) {
          if (r.tenant_code && r.state) dbStates[String(r.tenant_code).toUpperCase()] = r.state;
        }
        statesMap = { ...statesMap, ...dbStates };
      }
      if (Array.isArray(payRows) && payRows.length > 0) {
        const dbPay: typeof payConfigs = {};
        for (const p of payRows) {
          if (p.org_id) dbPay[String(p.org_id)] = p;
        }
        payConfigs = { ...payConfigs, ...dbPay };
      }
    } catch {
      // fallback to local
    }
  }
  const enriched = tenants.map((t) => {
    const st = statesMap[t.tenant_code?.toUpperCase()] || {};
    const payCfg =
      payConfigs[t.id] ||
      Object.values(payConfigs).find(
        (p) => p.tenant_code?.toUpperCase() === t.tenant_code?.toUpperCase()
      );
    return {
      ...t,
      branches_count: Array.isArray(st.outlets) ? st.outlets.length : 1,
      menu_items_count: Array.isArray(st.menuItems) ? st.menuItems.length : 0,
      tables_count: Array.isArray(st.tables) ? st.tables.length : 0,
      customers_count: Array.isArray(st.customers) ? st.customers.length : 0,
      live_orders_count: Array.isArray(st.orders) ? st.orders.length : t.total_orders,
      upi_vpa: payCfg?.upi_vpa || "",
      upi_enabled: Boolean(payCfg?.enabled && payCfg?.upi_vpa),
    };
  });

  return NextResponse.json({ ok: true, tenants: enriched });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.email) {
      return NextResponse.json(
        { ok: false, error: "email is required" },
        { status: 400 }
      );
    }
    const tenant = await upsertAdminTenantDb(body);
    return NextResponse.json({ ok: true, tenant });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { id, blocked, markSettled, total_orders, settled_income, pending_payment } =
      (await req.json()) as {
        id?: string;
        blocked?: boolean;
        markSettled?: boolean;
        total_orders?: number;
        settled_income?: number;
        pending_payment?: number;
      };

    if (!id) {
      return NextResponse.json({ ok: false, error: "id is required" }, { status: 400 });
    }

    const tenants = await listAdminTenantsDb();
    let updatedTenant = null;
    const next = tenants.map((t) => {
      if (t.id !== id) return t;
      const nextSettled = markSettled
        ? t.settled_income + t.pending_payment
        : settled_income ?? t.settled_income;
      const nextPending = markSettled
        ? 0
        : pending_payment ?? t.pending_payment;

      updatedTenant = {
        ...t,
        ...(blocked !== undefined
          ? {
              blocked,
              blocked_at: blocked ? new Date().toISOString() : undefined,
            }
          : {}),
        total_orders: total_orders ?? t.total_orders,
        settled_income: nextSettled,
        pending_payment: nextPending,
        last_active_at: new Date().toISOString(),
      };
      return updatedTenant;
    });

    if (!updatedTenant) {
      return NextResponse.json({ ok: false, error: "Tenant not found" }, { status: 404 });
    }
    await writeAdminTenantsDb(next);
    return NextResponse.json({ ok: true, tenant: updatedTenant });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}
