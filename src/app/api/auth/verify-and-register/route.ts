import { NextRequest, NextResponse } from "next/server";
import { hashPassword, readAccounts, writeAccounts } from "@/lib/authStore";
import { upsertAdminTenant } from "@/lib/tenantAdminStore";

export async function POST(req: NextRequest) {
  try {
    const { email, code, password, ownerName, restName, city, phone } = (await req.json()) as {
      email?: string;
      code?: string;
      password?: string;
      ownerName?: string;
      restName?: string;
      city?: string;
      phone?: string;
    };

    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !code?.trim() || !password || password.length < 6) {
      return NextResponse.json(
        { ok: false, error: "Email, 6-digit verification code, and password (min 6 chars) are required." },
        { status: 400 }
      );
    }

    const accounts = readAccounts();
    const rec = accounts[cleanEmail];
    if (!rec || rec.verificationCode !== code.trim()) {
      return NextResponse.json(
        { ok: false, error: "Invalid verification code. Please check and try again." },
        { status: 400 }
      );
    }
    if (rec.verificationExpiresAt && new Date(rec.verificationExpiresAt).getTime() < Date.now()) {
      return NextResponse.json(
        { ok: false, error: "Verification code expired. Please resend a new code." },
        { status: 400 }
      );
    }

    accounts[cleanEmail] = {
      ...rec,
      ownerName: ownerName?.trim() || rec.ownerName,
      restName: restName?.trim() || rec.restName,
      city: city?.trim() || rec.city,
      phone: phone?.trim() || rec.phone,
      passwordHash: hashPassword(password),
      verified: true,
      verificationCode: undefined,
      verificationExpiresAt: undefined,
    };
    writeAccounts(accounts);

    upsertAdminTenant({
      email: cleanEmail,
      owner_name: accounts[cleanEmail].ownerName,
      restaurant_name: accounts[cleanEmail].restName,
      city: accounts[cleanEmail].city,
      phone: accounts[cleanEmail].phone,
    });

    return NextResponse.json({
      ok: true,
      account: {
        email: cleanEmail,
        ownerName: accounts[cleanEmail].ownerName,
        restName: accounts[cleanEmail].restName,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Verification failed" },
      { status: 500 }
    );
  }
}
