import { NextRequest, NextResponse } from "next/server";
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
import { requireAdminAuth, logAuditEvent, getRequestIp } from "@/lib/adminAuth";

export type QueryStatus = "open" | "in_progress" | "resolved";

export interface SupportQuery {
  id: string;
  name: string;
  email: string;
  phone?: string;
  restaurant?: string;
  subject: string;
  message: string;
  source: "contact" | "help" | "onboarding";
  status: QueryStatus;
  admin_reply?: string;
  created_at: string;
  updated_at?: string;
}

const QUERIES_FILE = path.join(os.tmpdir(), "findine_admin_queries.json");
const QUERIES_CACHE_KEY = "admin-queries:list";
const QUERIES_CACHE_TTL_MS = 10_000;

const SEED_QUERIES: SupportQuery[] = [
  {
    id: "qry-1001",
    name: "Kabir Malhotra",
    email: "kabir@roastandember.in",
    phone: "+91 98201 44510",
    restaurant: "Roast & Ember Bistro",
    subject: "80mm Thermal Printer Setup",
    message:
      "Need help pairing our Epson TM-T82 80mm USB thermal printer with the Order Counter browser tab.",
    source: "contact",
    status: "open",
    created_at: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
  },
  {
    id: "qry-1002",
    name: "Ananya Kapoor",
    email: "ananya@beanbrioche.in",
    phone: "+91 98112 77320",
    restaurant: "Bean & Brioche Cafe",
    subject: "Multi-Outlet Table QR Rollout",
    message:
      "We are opening our second Pune outlet next week and want to clone our menu and generate 18 new Table QRs.",
    source: "contact",
    status: "in_progress",
    admin_reply: "Shared multi-outlet onboarding guide; scheduled call for 5 PM.",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
  },
  {
    id: "qry-1003",
    name: "Chef Devendra",
    email: "devendra@urbantandoor.in",
    phone: "+91 99104 88219",
    restaurant: "Urban Tandoor",
    subject: "Google Profile Place ID Verification",
    message:
      "Connected our Google Place ID on the Reviews page—confirmed all 5-star reviews are syncing properly!",
    source: "help",
    status: "resolved",
    admin_reply: "Verified live Places API sync and Review Greed 15-min SMS trigger.",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 22).toISOString(),
  },
];

function readQueries(): SupportQuery[] {
  try {
    if (fs.existsSync(QUERIES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(QUERIES_FILE, "utf8"));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return process.env.NODE_ENV === "production" ? [] : SEED_QUERIES;
}

function writeQueries(items: SupportQuery[]) {
  try {
    fs.writeFileSync(QUERIES_FILE, JSON.stringify(items, null, 2), "utf8");
  } catch {
    // ignore
  }
}

function toDbQueryRow(q: SupportQuery) {
  return {
    id: q.id,
    name: q.name,
    email: q.email,
    phone: q.phone || "",
    restaurant: q.restaurant || "",
    subject: q.subject || "General Inquiry",
    message: q.message,
    status: q.status,
    admin_reply: q.admin_reply || null,
    created_at: q.created_at,
    updated_at: q.updated_at || q.created_at,
  };
}

function fromDbQueryRow(row: Record<string, unknown>): SupportQuery {
  return {
    id: String(row.id || ""),
    name: String(row.name || ""),
    email: String(row.email || ""),
    phone: row.phone ? String(row.phone) : "",
    restaurant: row.restaurant ? String(row.restaurant) : "",
    subject: String(row.subject || "General Inquiry"),
    message: String(row.message || ""),
    source: "contact",
    status: (row.status as QueryStatus) || "open",
    admin_reply: row.admin_reply ? String(row.admin_reply) : undefined,
    created_at: String(row.created_at || new Date().toISOString()),
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "support:read");
  if (!auth.ok) return auth.response;
  const cached = getCached<SupportQuery[]>(QUERIES_CACHE_KEY);
  if (cached) {
    return NextResponse.json({ ok: true, queries: cached.value });
  }

  const items = await singleFlight(`sf:${QUERIES_CACHE_KEY}`, async () => {
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        const { data } = await sb
          .from("findine_queries")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200);
        if (Array.isArray(data) && data.length > 0) {
          const mapped = data.map((r) =>
            fromDbQueryRow(r as Record<string, unknown>)
          );
          setCached(QUERIES_CACHE_KEY, mapped, QUERIES_CACHE_TTL_MS);
          return mapped;
        }
      } catch {
        // fallback to tmpdir
      }
    }
    const sorted = readQueries().sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    setCached(QUERIES_CACHE_KEY, sorted, QUERIES_CACHE_TTL_MS);
    return sorted;
  });

  return NextResponse.json({ ok: true, queries: items });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<SupportQuery>;
    const name = body.name?.trim().slice(0, 120) || "";
    const email = body.email?.trim().toLowerCase().slice(0, 180) || "";
    const message = body.message?.trim().slice(0, 3000) || "";
    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message) {
      return NextResponse.json(
        { ok: false, error: "Valid name, email, and message are required." },
        { status: 400 }
      );
    }

    const items = readQueries();
    const now = new Date().toISOString();
    const created: SupportQuery = {
      id: `qry-${Date.now().toString().slice(-6)}-${Math.random()
        .toString(36)
        .slice(2, 5)}`,
      name,
      email,
      phone: body.phone?.trim().slice(0, 32) || "",
      restaurant: body.restaurant?.trim().slice(0, 120) || "",
      subject: body.subject?.trim().slice(0, 180) || "General Inquiry",
      message,
      source: body.source === "help" || body.source === "onboarding" ? body.source : "contact",
      status: "open",
      created_at: now,
      updated_at: now,
    };
    const next = [created, ...items].slice(0, 1000);
    writeQueries(next);
    invalidateCache(QUERIES_CACHE_KEY);

    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        await sb
          .from("findine_queries")
          .upsert(toDbQueryRow(created), { onConflict: "id" });
      } catch {
        // ignore
      }
    }

    return NextResponse.json({ ok: true, query: created });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to save query",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminAuth(req, "support:manage");
  if (!auth.ok) return auth.response;
  try {
    const { id, status, admin_reply } = (await req.json()) as {
      id?: string;
      status?: QueryStatus;
      admin_reply?: string;
    };
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "id is required" },
        { status: 400 }
      );
    }
    const items = readQueries();
    const now = new Date().toISOString();
    let updatedItem: SupportQuery | null = null;

    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        const { data: dbExisting } = await sb
          .from("findine_queries")
          .select("*")
          .eq("id", id)
          .limit(1)
          .maybeSingle();
        if (dbExisting) {
          const base = fromDbQueryRow(dbExisting as Record<string, unknown>);
          updatedItem = {
            ...base,
            ...(status ? { status } : {}),
            ...(admin_reply !== undefined ? { admin_reply } : {}),
            updated_at: now,
          };
          await sb
            .from("findine_queries")
            .upsert(toDbQueryRow(updatedItem), { onConflict: "id" });
        }
      } catch {
        // fallback to local
      }
    }

    const next = items.map((q) => {
      if (q.id !== id) return q;
      const merged: SupportQuery = updatedItem || {
        ...q,
        ...(status ? { status } : {}),
        ...(admin_reply !== undefined ? { admin_reply } : {}),
        updated_at: now,
      };
      updatedItem = merged;
      return merged;
    });
    if (!updatedItem) {
      return NextResponse.json(
        { ok: false, error: "Query not found" },
        { status: 404 }
      );
    }
    writeQueries(next);
    invalidateCache(QUERIES_CACHE_KEY);
    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action: "query_update",
      target_entity: "support_query",
      target_id: id,
      new_value: { status, has_reply: admin_reply !== undefined },
      ip_address: getRequestIp(req),
    });
    return NextResponse.json({ ok: true, query: updatedItem });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to update query",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminAuth(req, "support:manage");
  if (!auth.ok) return auth.response;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json(
      { ok: false, error: "id is required" },
      { status: 400 }
    );
  }
  const items = readQueries();
  const next = items.filter((q) => q.id !== id);
  writeQueries(next);
  invalidateCache(QUERIES_CACHE_KEY);

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("findine_queries").delete().eq("id", id);
    } catch {
      // ignore
    }
  }
  await logAuditEvent({
    admin_id: auth.session.sub,
    admin_email: auth.session.email,
    admin_role: auth.session.role,
    action: "query_delete",
    target_entity: "support_query",
    target_id: id,
    ip_address: getRequestIp(req),
  });

  return NextResponse.json({ ok: true });
}
