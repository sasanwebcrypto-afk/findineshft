import { NextRequest, NextResponse } from "next/server";
import { hashPassword, readAccounts, writeAccounts } from "@/lib/authStore";

export async function POST(req: NextRequest) {
  try {
    const { name, email, password, role, restName } = (await req.json()) as {
      name?: string;
      email?: string;
      password?: string;
      role?: string;
      restName?: string;
    };

    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { ok: false, error: "Valid email is required." },
        { status: 400 }
      );
    }
    if (!password || password.length < 4) {
      return NextResponse.json(
        { ok: false, error: "Password must be at least 4 characters." },
        { status: 400 }
      );
    }

    const accounts = readAccounts();
    const existing = accounts[cleanEmail];
    accounts[cleanEmail] = {
      ...existing,
      email: cleanEmail,
      passwordHash: hashPassword(password),
      ownerName: name?.trim() || existing?.ownerName || "Staff Member",
      restName: restName?.trim() || existing?.restName || "Findine Workspace",
      role: role || existing?.role || "waiter",
      verified: true,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };
    writeAccounts(accounts);

    return NextResponse.json({ ok: true, email: cleanEmail });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save credentials" },
      { status: 500 }
    );
  }
}
