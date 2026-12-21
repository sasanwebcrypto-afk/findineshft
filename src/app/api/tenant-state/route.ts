import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const STATE_FILE = path.join(process.cwd(), ".findine-tenant-states.json");

function readAllStates(): Record<string, unknown> {
  try {
    if (!fs.existsSync(STATE_FILE)) return {};
    const raw = fs.readFileSync(STATE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllStates(data: Record<string, unknown>) {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(data), "utf8");
  } catch {
    // ignore
  }
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("tenant_code")?.trim().toUpperCase() || "";
  if (!code) {
    return NextResponse.json({ found: false });
  }

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_tenant_states")
        .select("state")
        .eq("tenant_code", code)
        .maybeSingle();
      if (data?.state) {
        return NextResponse.json({ found: true, state: data.state });
      }
    } catch {
      // fallback to local
    }
  }

  const all = readAllStates();
  const state = all[code] || null;
  if (!state) {
    return NextResponse.json({ found: false });
  }
  return NextResponse.json({ found: true, state });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body?.tenant_code || "").trim().toUpperCase();
    if (!code || !body?.state) {
      return NextResponse.json({ error: "tenant_code and state required" }, { status: 400 });
    }

    const all = readAllStates();
    all[code] = body.state;
    writeAllStates(all);

    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        await sb.from("findine_tenant_states").upsert(
          {
            tenant_code: code,
            state: body.state,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "tenant_code" }
        );
      } catch {
        // ignore
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}
