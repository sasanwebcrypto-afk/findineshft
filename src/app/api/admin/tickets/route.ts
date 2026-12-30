import { NextRequest, NextResponse } from "next/server";
import {
  getRequestIp,
  logAuditEvent,
  requireAdminAuth,
} from "@/lib/adminAuth";
import {
  listSupportTicketsDb,
  upsertSupportTicketDb,
} from "@/lib/adminStore";
import type { SupportTicket, TicketPriority, TicketStatus } from "@/lib/adminTypes";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "support:read");
  if (!auth.ok) return auth.response;

  const tickets = await listSupportTicketsDb();
  const status = req.nextUrl.searchParams.get("status") || "all";
  const priority = req.nextUrl.searchParams.get("priority") || "all";
  const q = req.nextUrl.searchParams.get("search")?.trim().toLowerCase() || "";

  let filtered = tickets;
  if (status !== "all") filtered = filtered.filter((t) => t.status === status);
  if (priority !== "all") filtered = filtered.filter((t) => t.priority === priority);
  if (q) {
    filtered = filtered.filter(
      (t) =>
        t.ticket_number.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.contact_name.toLowerCase().includes(q) ||
        t.contact_email.toLowerCase().includes(q) ||
        (t.restaurant_name || "").toLowerCase().includes(q)
    );
  }

  const resolved = tickets.filter((t) => t.resolved_at);
  const avgResHours =
    resolved.length > 0
      ? Number(
          (
            resolved.reduce(
              (s, t) =>
                s +
                Math.max(
                  0,
                  (Date.parse(t.resolved_at || t.updated_at) - Date.parse(t.created_at)) /
                    3_600_000
                ),
              0
            ) / resolved.length
          ).toFixed(1)
        )
      : 0;
  const csatList = tickets
    .map((t) => t.csat_rating)
    .filter((v): v is number => typeof v === "number" && v > 0);
  const avgCsat =
    csatList.length > 0
      ? Number((csatList.reduce((s, v) => s + v, 0) / csatList.length).toFixed(2))
      : 0;

  return NextResponse.json({
    ok: true,
    tickets: filtered,
    summary: {
      total: tickets.length,
      open: tickets.filter((t) => t.status === "open").length,
      in_progress: tickets.filter((t) => t.status === "in_progress").length,
      waiting_customer: tickets.filter((t) => t.status === "waiting_customer").length,
      resolved: tickets.filter((t) => t.status === "resolved" || t.status === "closed").length,
      unresolved_high_priority: tickets.filter(
        (t) =>
          (t.priority === "high" || t.priority === "critical") &&
          t.status !== "resolved" &&
          t.status !== "closed"
      ).length,
      avg_resolution_hours: avgResHours,
      avg_csat: avgCsat,
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminAuth(req, "support:manage");
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    if (!body?.subject?.trim() || !body?.contact_name?.trim() || !body?.contact_email?.trim()) {
      return NextResponse.json(
        { ok: false, error: "subject, contact_name, and contact_email are required." },
        { status: 400 }
      );
    }
    const now = new Date().toISOString();
    const id = `tkt-${Date.now()}`;
    const ticket: SupportTicket = {
      id,
      ticket_number: `TKT-${String(Date.now()).slice(-6)}`,
      tenant_code: body.tenant_code ? String(body.tenant_code).toUpperCase() : null,
      restaurant_name: String(body.restaurant_name || "").trim(),
      contact_name: String(body.contact_name).trim(),
      contact_email: String(body.contact_email).trim().toLowerCase(),
      contact_phone: String(body.contact_phone || "").trim(),
      subject: String(body.subject).trim(),
      description: String(body.description || body.subject).trim(),
      category: String(body.category || "general"),
      priority: (body.priority as TicketPriority) || "medium",
      status: "open",
      assigned_to: body.assigned_to || auth.session.email,
      internal_notes: [],
      messages: [],
      source: "admin",
      created_at: now,
      updated_at: now,
    };
    const saved = await upsertSupportTicketDb(ticket);
    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action: "ticket_create",
      target_entity: "support_ticket",
      target_id: saved.ticket_number,
      new_value: { subject: saved.subject, priority: saved.priority },
      ip_address: getRequestIp(req),
    });
    return NextResponse.json({ ok: true, ticket: saved });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminAuth(req, "support:manage");
  if (!auth.ok) return auth.response;
  try {
    const body = (await req.json()) as {
      id?: string;
      status?: TicketStatus;
      priority?: TicketPriority;
      assigned_to?: string;
      reply?: string;
      internal_note?: string;
      csat_rating?: number;
    };
    if (!body.id) {
      return NextResponse.json({ ok: false, error: "id is required." }, { status: 400 });
    }
    const tickets = await listSupportTicketsDb();
    const existing = tickets.find((t) => t.id === body.id);
    if (!existing) {
      return NextResponse.json({ ok: false, error: "Ticket not found." }, { status: 404 });
    }
    const now = new Date().toISOString();
    const nextMessages = body.reply?.trim()
      ? [
          ...existing.messages,
          {
            id: `msg-${Date.now()}`,
            sender: "admin" as const,
            sender_name: auth.session.name || auth.session.email,
            body: body.reply.trim(),
            created_at: now,
          },
        ]
      : existing.messages;
    const nextNotes = body.internal_note?.trim()
      ? [
          ...existing.internal_notes,
          {
            id: `note-${Date.now()}`,
            sender: "admin" as const,
            sender_name: auth.session.name || auth.session.email,
            body: body.internal_note.trim(),
            internal: true,
            created_at: now,
          },
        ]
      : existing.internal_notes;
    const nextStatus = body.status || existing.status;
    const updated = await upsertSupportTicketDb({
      ...existing,
      status: nextStatus,
      priority: body.priority || existing.priority,
      assigned_to: body.assigned_to !== undefined ? body.assigned_to : existing.assigned_to,
      messages: nextMessages,
      internal_notes: nextNotes,
      csat_rating: body.csat_rating ?? existing.csat_rating,
      first_response_at:
        existing.first_response_at || (body.reply?.trim() ? now : null),
      resolved_at:
        nextStatus === "resolved" || nextStatus === "closed"
          ? existing.resolved_at || now
          : existing.resolved_at,
    });
    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action: "ticket_update",
      target_entity: "support_ticket",
      target_id: existing.ticket_number,
      previous_value: { status: existing.status, priority: existing.priority },
      new_value: { status: updated.status, priority: updated.priority },
      ip_address: getRequestIp(req),
    });
    return NextResponse.json({ ok: true, ticket: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}
