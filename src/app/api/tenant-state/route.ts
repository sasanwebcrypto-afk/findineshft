import { NextRequest, NextResponse } from "next/server";
import { isIfNoneMatchHit } from "@/lib/fastCache";
import {
  getTenantStateCached,
  normalizeTenantCode,
  saveDashboardTenantStateAtomic,
} from "@/lib/tenantStateStore";
import { TenantStateBlob } from "@/lib/tenantStateMerge";

export async function GET(req: NextRequest) {
  const code = normalizeTenantCode(req.nextUrl.searchParams.get("tenant_code"));
  if (!code || code === "FN-000000") {
    return NextResponse.json({ found: false }, { status: 200 });
  }

  const res = await getTenantStateCached(code);
  if (isIfNoneMatchHit(req.headers.get("if-none-match"), res.etag)) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: res.etag,
        "Cache-Control": "no-cache",
      },
    });
  }

  if (!res.found || !res.state) {
    return NextResponse.json(
      { found: false },
      {
        headers: {
          ETag: res.etag,
          "Cache-Control": "no-store",
        },
      }
    );
  }

  return NextResponse.json(
    { found: true, state: res.state, updated_at: res.updated_at },
    {
      headers: {
        ETag: res.etag,
        "Cache-Control": "no-cache",
      },
    }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = normalizeTenantCode(body?.tenant_code);
    if (!code || code === "FN-000000" || !body?.state || typeof body.state !== "object") {
      return NextResponse.json(
        { ok: false, error: "Invalid tenant state payload" },
        { status: 400 }
      );
    }

    const saved = await saveDashboardTenantStateAtomic(
      code,
      body.state as TenantStateBlob
    );
    if (!saved) {
      return NextResponse.json(
        { ok: false, error: "Failed to persist tenant state" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { ok: true, updated_at: saved.updated_at },
      {
        headers: {
          ETag: saved.etag,
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Save failed" },
      { status: 500 }
    );
  }
}
