import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const STATE_FILE = path.join(os.tmpdir(), "findine_tenant_states.json");

function readLocalStates(): Record<string, Record<string, unknown>> {
  try {
    if (!fs.existsSync(STATE_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalStates(data: Record<string, Record<string, unknown>>) {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(data), "utf8");
  } catch {
    // ignore
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    let tenantCode = String(body?.tenant_code || "").trim().toUpperCase();
    const qrToken = String(body?.qr_token || "").trim();
    const order = body?.order;
    const kot = body?.kot;

    if (!order || !order.id) {
      return NextResponse.json({ ok: false, error: "order is required" }, { status: 400 });
    }

    const sb = getSupabaseAdmin();

    // Resolve tenant_code from qr_token via findine_menus if not provided
    if ((!tenantCode || tenantCode === "FN-000000") && qrToken && sb) {
      const { data: menus } = await sb.from("findine_menus").select("tenant_code, qr_tokens");
      if (Array.isArray(menus)) {
        const match = menus.find(
          (m) => Array.isArray(m.qr_tokens) && m.qr_tokens.includes(qrToken)
        );
        if (match?.tenant_code) {
          tenantCode = String(match.tenant_code).trim().toUpperCase();
        }
      }
    }

    if (!tenantCode || tenantCode === "FN-000000") {
      return NextResponse.json(
        { ok: false, error: "Could not resolve restaurant tenant_code" },
        { status: 404 }
      );
    }

    let currentState: Record<string, unknown> | null = null;
    if (sb) {
      const { data } = await sb
        .from("findine_tenant_states")
        .select("state")
        .eq("tenant_code", tenantCode)
        .maybeSingle();
      if (data?.state && typeof data.state === "object") {
        currentState = data.state as Record<string, unknown>;
      }
    }

    if (!currentState) {
      const allLocal = readLocalStates();
      currentState = allLocal[tenantCode] || null;
    }

    if (!currentState) {
      return NextResponse.json({ ok: false, error: "Tenant state not found" }, { status: 404 });
    }

    const prevOrders = Array.isArray(currentState.orders) ? currentState.orders : [];
    const prevKots = Array.isArray(currentState.kots) ? currentState.kots : [];
    const prevTables = Array.isArray(currentState.tables) ? currentState.tables : [];
    const prevNotifs = Array.isArray(currentState.notifications) ? currentState.notifications : [];
    const prevLedger = Array.isArray(currentState.ledger) ? currentState.ledger : [];

    const enrichedOrder = order.invoice_number
      ? order
      : {
          ...order,
          invoice_number: `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${
            String(order.order_number || "100").replace(/[^A-Za-z0-9]/g, "").slice(-6) || "100"
          }`,
        };

    const orderExists = prevOrders.some((o: { id?: string }) => o?.id === enrichedOrder.id);
    const nextOrders = orderExists ? prevOrders : [enrichedOrder, ...prevOrders];

    // Idempotently ensure ₹1 per dish fee ledger entry is never missed for remote/QR orders
    const idempKey = `order_fee_${enrichedOrder.id}`;
    const ledgerExists = prevLedger.some(
      (l: { idempotency_key?: string }) => l?.idempotency_key === idempKey
    );
    const dishCount = Array.isArray(enrichedOrder.items)
      ? enrichedOrder.items.reduce(
          (sum: number, it: { quantity?: number }) => sum + Number(it?.quantity || 0),
          0
        )
      : 0;
    const nextLedger =
      !ledgerExists && !enrichedOrder.is_held && dishCount > 0
        ? [
            {
              id: `fee-${Date.now()}`,
              organization_id: enrichedOrder.organization_id || "",
              outlet_id: enrichedOrder.outlet_id || "",
              order_id: enrichedOrder.id,
              order_number: enrichedOrder.order_number || "ORD",
              fee_amount: Number(dishCount.toFixed(2)),
              status: "charged",
              idempotency_key: idempKey,
              billed_at: enrichedOrder.created_at || new Date().toISOString(),
            },
            ...prevLedger,
          ]
        : prevLedger;

    const kotTicket = kot || {
      id: `kot-${Date.now()}`,
      organization_id: order.organization_id || "",
      outlet_id: order.outlet_id || "",
      order_id: order.id,
      order_number: order.order_number || "ORD",
      table_number: order.table_number || null,
      kot_number: `KOT-${101 + prevKots.length}`,
      station: "Main Kitchen",
      items: Array.isArray(order.items)
        ? order.items.map((i: { name: string; quantity: number; variant_name?: string; special_instructions?: string }) => ({
            name: i.name,
            quantity: i.quantity,
            variant_name: i.variant_name,
            special_instructions: i.special_instructions,
          }))
        : [],
      status: "new",
      created_at: order.created_at || new Date().toISOString(),
    };

    const kotExists = prevKots.some((k: { order_id?: string; id?: string }) => k?.id === kotTicket.id || k?.order_id === order.id);
    const nextKots = kotExists ? prevKots : [kotTicket, ...prevKots];

    const nextTables = order.table_id
      ? prevTables.map((t: { id?: string }) =>
          t?.id === order.table_id ? { ...t, status: "occupied" } : t
        )
      : prevTables;

    const notif = {
      id: `notif-live-${order.id}`,
      title: `New ${String(order.source || "QR").toUpperCase()} Order`,
      message: `${order.order_number || "Order"} (${order.table_number ? `Table ${order.table_number}` : order.order_type || "Dine-In"}) — ₹${order.total_amount ?? 0}`,
      target_role: "all",
      type: "info",
      created_at: order.created_at || new Date().toISOString(),
      is_read: false,
    };
    const notifExists = prevNotifs.some((n: { id?: string }) => n?.id === notif.id);
    const nextNotifs = notifExists ? prevNotifs : [notif, ...prevNotifs];

    const nextState = {
      ...currentState,
      orders: nextOrders,
      kots: nextKots,
      tables: nextTables,
      notifications: nextNotifs,
      ledger: nextLedger,
    };

    const allLocal = readLocalStates();
    allLocal[tenantCode] = nextState;
    writeLocalStates(allLocal);

    if (sb) {
      await sb.from("findine_tenant_states").upsert(
        {
          tenant_code: tenantCode,
          state: nextState,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "tenant_code" }
      );
    }

    return NextResponse.json({ ok: true, tenant_code: tenantCode, kot_number: kotTicket.kot_number });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to push live KOT" },
      { status: 500 }
    );
  }
}
