import { NextRequest, NextResponse } from "next/server";
import { hashPassword, getAccountDb } from "@/lib/authStore";
import { listAdminTenantsDb } from "@/lib/tenantAdminStore";

export async function POST(req: NextRequest) {
  try {
    const { email, password } = (await req.json()) as {
      email?: string;
      password?: string;
    };
    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return NextResponse.json(
        { ok: false, error: "Email and password are required." },
        { status: 400 }
      );
    }

    const tenants = await listAdminTenantsDb();
    const blockedTenant = tenants.find(
      (t) => t.email.toLowerCase() === cleanEmail && t.blocked
    );
    if (blockedTenant) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Your account has been blocked by Findine Admin. Contact support at 7359399121.",
        },
        { status: 403 }
      );
    }

    const rec = await getAccountDb(cleanEmail);
    if (rec) {
      if (!rec.verified) {
        return NextResponse.json(
          { ok: false, error: "Please verify your email address before logging in." },
          { status: 403 }
        );
      }
      if (rec.passwordHash !== hashPassword(password)) {
        return NextResponse.json(
          { ok: false, error: "Incorrect email or password." },
          { status: 401 }
        );
      }
      return NextResponse.json({
        ok: true,
        account: {
          email: rec.email,
          ownerName: rec.ownerName,
          restName: rec.restName,
          role: rec.role || "owner",
          city: rec.city || "",
          phone: rec.phone || "",
          org_id: rec.org_id || "",
          tenant_code: rec.tenant_code || "",
        },
      });
    }

    return NextResponse.json(
      { ok: false, error: "No account found for this email. Please sign up first." },
      { status: 401 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
