import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";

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

const SEED_QUERIES: SupportQuery[] = [
  {
    id: "qry-1001",
    name: "Kabir Malhotra",
    email: "kabir@roastandember.in",
    phone: "+91 98201 44510",
    restaurant: "Roast & Ember Bistro",
    subject: "80mm Thermal Printer Setup",
    message: "Need help pairing our Epson TM-T82 80mm USB thermal printer with the Order Counter browser tab.",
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
    message: "We are opening our second Pune outlet next week and want to clone our menu and generate 18 new Table QRs.",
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
    message: "Connected our Google Place ID on the Reviews page—confirmed all 5-star reviews are syncing properly!",
    source: "help",
    status: "resolved",
    admin_reply: "Verified live Places API sync and Review Greed 2-hour coupon.",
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
  return SEED_QUERIES;
}

function writeQueries(items: SupportQuery[]) {
  try {
    fs.writeFileSync(QUERIES_FILE, JSON.stringify(items, null, 2), "utf8");
  } catch {
    // ignore
  }
}

export async function GET() {
  const items = readQueries().sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  return NextResponse.json({ ok: true, queries: items });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<SupportQuery>;
    if (!body.name?.trim() || !body.email?.trim() || !body.message?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Name, email, and message are required." },
        { status: 400 }
      );
    }

    const items = readQueries();
    const created: SupportQuery = {
      id: `qry-${Date.now().toString().slice(-6)}`,
      name: body.name.trim(),
      email: body.email.trim(),
      phone: body.phone?.trim() || "",
      restaurant: body.restaurant?.trim() || "",
      subject: body.subject?.trim() || "General Inquiry",
      message: body.message.trim(),
      source: body.source || "contact",
      status: "open",
      created_at: new Date().toISOString(),
    };
    const next = [created, ...items];
    writeQueries(next);
    return NextResponse.json({ ok: true, query: created });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save query" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { id, status, admin_reply } = (await req.json()) as {
      id?: string;
      status?: QueryStatus;
      admin_reply?: string;
    };
    if (!id) {
      return NextResponse.json({ ok: false, error: "id is required" }, { status: 400 });
    }
    const items = readQueries();
    let updatedItem: SupportQuery | null = null;
    const next = items.map((q) => {
      if (q.id !== id) return q;
      updatedItem = {
        ...q,
        ...(status ? { status } : {}),
        ...(admin_reply !== undefined ? { admin_reply } : {}),
        updated_at: new Date().toISOString(),
      };
      return updatedItem;
    });
    if (!updatedItem) {
      return NextResponse.json({ ok: false, error: "Query not found" }, { status: 404 });
    }
    writeQueries(next);
    return NextResponse.json({ ok: true, query: updatedItem });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to update query" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "id is required" }, { status: 400 });
  }
  const items = readQueries();
  const next = items.filter((q) => q.id !== id);
  writeQueries(next);
  return NextResponse.json({ ok: true });
}
