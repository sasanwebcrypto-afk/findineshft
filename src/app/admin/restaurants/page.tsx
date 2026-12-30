"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Ban,
  CheckCircle2,
  ExternalLink,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  ConfirmDialog,
  DataTable,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  Modal,
  PageHeader,
  StatusBadge,
  formatDateTime,
  formatMoney,
  type TableColumn,
} from "@/components/admin/AdminPrimitives";

interface RestaurantRow {
  id: string;
  tenant_code: string;
  restaurant_name: string;
  owner_name: string;
  email: string;
  phone?: string;
  city?: string;
  state_name?: string;
  created_at: string;
  last_active_at: string;
  outlets_count: number;
  live_orders_count: number;
  billable_orders_count: number;
  platform_revenue: number;
  outstanding_fees: number;
  account_status: "active" | "inactive" | "suspended" | "pending";
  is_verified: boolean;
  blocked: boolean;
  is_demo?: boolean;
}

export default function RestaurantsPage() {
  const { can, toast } = useAdmin();
  const [rows, setRows] = useState<RestaurantRow[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, inactive: 0, suspended: 0, verified: 0 });
  const [cityFilter, setCityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<{ row: RestaurantRow; action: "suspend" | "activate" | "verify" } | null>(null);
  const [editTarget, setEditTarget] = useState<RestaurantRow | null>(null);
  const [editForm, setEditForm] = useState({ restaurant_name: "", owner_name: "", phone: "", city: "", state_name: "" });

  const load = useCallback(async () => {
    setError("");
    try {
      const qs = new URLSearchParams();
      if (cityFilter !== "all") qs.set("city", cityFilter);
      if (statusFilter !== "all") qs.set("status", statusFilter);
      qs.set("pageSize", "200");
      const res = await fetch(`/api/admin/tenants?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load restaurants.");
        return;
      }
      setRows(data.tenants || []);
      setCities(data.cities || []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setError("Network error loading restaurants.");
    } finally {
      setLoading(false);
    }
  }, [cityFilter, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const mutateTenant = async (payload: Record<string, unknown>, successMsg: string) => {
    try {
      const res = await fetch("/api/admin/tenants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast(data?.error || "Update failed", "error");
        return;
      }
      toast(successMsg, "success");
      load();
    } catch {
      toast("Network error updating restaurant", "error");
    }
  };

  const columns: TableColumn<RestaurantRow>[] = [
    {
      key: "tenant_code",
      label: "ID",
      sortable: true,
      sortValue: (r) => r.tenant_code,
      render: (r) => (
        <Link
          href={`/admin/restaurants/${encodeURIComponent(r.tenant_code)}`}
          className="font-mono text-[11px] font-semibold text-[#176B50] hover:underline"
        >
          {r.tenant_code}
        </Link>
      ),
    },
    {
      key: "restaurant_name",
      label: "Business Name",
      sortable: true,
      sortValue: (r) => r.restaurant_name,
      render: (r) => (
        <div>
          <Link
            href={`/admin/restaurants/${encodeURIComponent(r.tenant_code)}`}
            className="font-semibold text-[#17211D] hover:text-[#176B50] inline-flex items-center gap-1"
          >
            {r.restaurant_name}
            {r.is_verified && <ShieldCheck className="w-3.5 h-3.5 text-[#16A36A]" />}
            {r.is_demo && (
              <span className="px-1.5 py-0.5 rounded bg-[#E9A23B]/20 text-[#9C6514] text-[9px] font-bold">
                DEMO
              </span>
            )}
          </Link>
          <div className="text-[11px] text-[#748078]">{r.email}</div>
        </div>
      ),
    },
    {
      key: "owner_name",
      label: "Owner / Phone",
      sortable: true,
      sortValue: (r) => r.owner_name,
      render: (r) => (
        <div>
          <div className="font-medium text-[#17211D]">{r.owner_name}</div>
          <div className="text-[11px] text-[#748078]">{r.phone || "—"}</div>
        </div>
      ),
    },
    {
      key: "city",
      label: "City / State",
      sortable: true,
      sortValue: (r) => r.city || "",
      render: (r) => (
        <div className="text-[11px]">
          <div className="font-medium text-[#17211D]">{r.city || "—"}</div>
          <div className="text-[#748078]">{r.state_name || ""}</div>
        </div>
      ),
    },
    {
      key: "created_at",
      label: "Registered",
      sortable: true,
      sortValue: (r) => Date.parse(r.created_at) || 0,
      render: (r) => (
        <span className="text-[11px] text-[#748078] whitespace-nowrap">
          {formatDateTime(r.created_at)}
        </span>
      ),
    },
    {
      key: "outlets_count",
      label: "Outlets",
      align: "center",
      sortable: true,
      sortValue: (r) => r.outlets_count,
      render: (r) => <span className="tabular-nums font-medium">{r.outlets_count}</span>,
    },
    {
      key: "live_orders_count",
      label: "Orders / Billable",
      align: "right",
      sortable: true,
      sortValue: (r) => r.live_orders_count,
      render: (r) => (
        <div className="tabular-nums">
          <div className="font-semibold text-[#17211D]">{r.live_orders_count}</div>
          <div className="text-[10.5px] text-[#748078]">{r.billable_orders_count} billable</div>
        </div>
      ),
    },
    {
      key: "platform_revenue",
      label: "Platform Fee",
      align: "right",
      sortable: true,
      sortValue: (r) => r.platform_revenue,
      render: (r) => (
        <div className="tabular-nums">
          <div className="font-semibold text-[#176B50]">{formatMoney(r.platform_revenue)}</div>
          {r.outstanding_fees > 0 && (
            <div className="text-[10px] text-[#DC4C4C]">Due {formatMoney(r.outstanding_fees)}</div>
          )}
        </div>
      ),
    },
    {
      key: "account_status",
      label: "Status",
      sortable: true,
      sortValue: (r) => r.account_status,
      render: (r) => <StatusBadge status={r.account_status} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <Link
            href={`/admin/restaurants/${encodeURIComponent(r.tenant_code)}`}
            className="p-1.5 rounded-lg border border-[#E7ECE8] bg-white text-[#176B50] hover:bg-[#F7F9F8]"
            title="Open Restaurant 360°"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          {can("tenants:manage") && (
            <button
              type="button"
              onClick={() => {
                setEditTarget(r);
                setEditForm({
                  restaurant_name: r.restaurant_name,
                  owner_name: r.owner_name,
                  phone: r.phone || "",
                  city: r.city || "",
                  state_name: r.state_name || "",
                });
              }}
              className="p-1.5 rounded-lg border border-[#E7ECE8] bg-white text-[#424E47] hover:bg-[#F7F9F8]"
              title="Edit restaurant"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          {can("tenants:manage") && !r.is_verified && (
            <button
              type="button"
              onClick={() => setConfirmTarget({ row: r, action: "verify" })}
              className="p-1.5 rounded-lg border border-[#16A36A]/30 bg-[#16A36A]/5 text-[#16A36A]"
              title="Verify restaurant"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
            </button>
          )}
          {can("tenants:suspend") && (
            <button
              type="button"
              onClick={() =>
                setConfirmTarget({
                  row: r,
                  action: r.blocked ? "activate" : "suspend",
                })
              }
              className={`p-1.5 rounded-lg border ${
                r.blocked
                  ? "border-[#16A36A]/30 bg-[#16A36A]/5 text-[#16A36A]"
                  : "border-[#DC4C4C]/30 bg-[#DC4C4C]/5 text-[#DC4C4C]"
              }`}
              title={r.blocked ? "Reactivate" : "Suspend"}
            >
              {r.blocked ? <Unlock className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Restaurants"
        description="Manage all multi-tenant restaurants, verification status, suspension, and 360° profiles."
        actions={
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium text-[#17211D]"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <KpiCard label="Total" value={summary.total} />
        <KpiCard label="Active" value={summary.active} tone="success" />
        <KpiCard label="Inactive" value={summary.inactive} tone="warning" />
        <KpiCard label="Suspended" value={summary.suspended} tone="error" />
        <KpiCard label="Verified" value={summary.verified} tone="brand" />
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          exportUrl="/api/admin/export?type=restaurants"
          searchPlaceholder="Search name, owner, email, ID..."
          searchFilter={(r, q) =>
            r.restaurant_name.toLowerCase().includes(q) ||
            r.owner_name.toLowerCase().includes(q) ||
            r.email.toLowerCase().includes(q) ||
            r.tenant_code.toLowerCase().includes(q) ||
            (r.city || "").toLowerCase().includes(q)
          }
          toolbarExtra={
            <>
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="h-8 px-2.5 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs"
              >
                <option value="all">All cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-8 px-2.5 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
                <option value="pending">Pending</option>
              </select>
            </>
          }
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.action === "suspend"
            ? "Suspend Restaurant?"
            : confirmTarget?.action === "verify"
            ? "Verify Restaurant?"
            : "Reactivate Restaurant?"
        }
        message={
          confirmTarget?.action === "suspend"
            ? `This will immediately block dashboard access for ${confirmTarget.row.restaurant_name} (${confirmTarget.row.tenant_code}) and record an audit event.`
            : confirmTarget?.action === "verify"
            ? `Mark ${confirmTarget?.row.restaurant_name} as a verified business on Findine.`
            : `Restore full workspace access for ${confirmTarget?.row.restaurant_name}.`
        }
        confirmLabel={
          confirmTarget?.action === "suspend"
            ? "Suspend"
            : confirmTarget?.action === "verify"
            ? "Verify"
            : "Reactivate"
        }
        danger={confirmTarget?.action === "suspend"}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => {
          if (!confirmTarget) return;
          const { row, action } = confirmTarget;
          setConfirmTarget(null);
          if (action === "suspend") {
            mutateTenant({ id: row.id, blocked: true, account_status: "suspended" }, "Restaurant suspended");
          } else if (action === "activate") {
            mutateTenant({ id: row.id, blocked: false, account_status: "active" }, "Restaurant reactivated");
          } else {
            mutateTenant({ id: row.id, is_verified: true }, "Restaurant verified");
          }
        }}
      />

      <Modal
        open={Boolean(editTarget)}
        title={`Edit ${editTarget?.restaurant_name || "Restaurant"}`}
        onClose={() => setEditTarget(null)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editTarget) return;
            mutateTenant({ id: editTarget.id, ...editForm }, "Restaurant profile updated");
            setEditTarget(null);
          }}
          className="space-y-3 text-xs"
        >
          {(["restaurant_name", "owner_name", "phone", "city", "state_name"] as const).map((field) => (
            <div key={field}>
              <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">
                {field.replace("_", " ")}
              </label>
              <input
                value={editForm[field]}
                onChange={(e) => setEditForm((p) => ({ ...p, [field]: e.target.value }))}
                className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs"
              />
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="px-3.5 py-1.5 rounded-lg border border-[#E7ECE8] text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#176B50] text-white text-xs font-semibold"
            >
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
