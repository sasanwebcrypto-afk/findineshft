"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  hasPermission,
  type AdminPermission,
  type AdminRole,
  type DateRangePreset,
} from "@/lib/adminTypes";
import { CheckCircle2, AlertTriangle, XCircle, X } from "lucide-react";

export interface AdminSessionUser {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  permissions: AdminPermission[];
  exp?: number;
}

export interface ToastItem {
  id: string;
  kind: "success" | "error" | "warning" | "info";
  message: string;
}

interface AdminContextValue {
  session: AdminSessionUser | null;
  loading: boolean;
  can: (perm: AdminPermission) => boolean;
  range: DateRangePreset;
  setRange: (r: DateRangePreset) => void;
  customFrom: string;
  customTo: string;
  setCustomRange: (from: string, to: string) => void;
  rangeQuery: string;
  toast: (message: string, kind?: ToastItem["kind"]) => void;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginRoute = pathname === "/admin/login";

  const [session, setSession] = useState<AdminSessionUser | null>(null);
  const [loading, setLoading] = useState(!isLoginRoute);
  const [range, setRange] = useState<DateRangePreset>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback((message: string, kind: ToastItem["kind"] = "info") => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev, { id, kind, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/auth", { cache: "no-store" });
      if (!res.ok) {
        setSession(null);
        if (!isLoginRoute) {
          router.replace(`/admin/login?redirect=${encodeURIComponent(pathname || "/admin")}`);
        }
        return;
      }
      const data = await res.json();
      if (data?.isAdmin) {
        setSession({
          id: data.id,
          email: data.email,
          name: data.name || data.email,
          role: data.role,
          permissions: Array.isArray(data.permissions) ? data.permissions : [],
          exp: data.exp,
        });
      } else {
        setSession(null);
        if (!isLoginRoute) router.replace("/admin/login");
      }
    } catch {
      // Don't forcefully log out on transient network blips; keep existing session state
    } finally {
      setLoading(false);
    }
  }, [isLoginRoute, pathname, router]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (isLoginRoute) {
        setLoading(false);
        return;
      }
      void refreshSession();
    }, 0);
    return () => clearTimeout(t);
  }, [isLoginRoute, refreshSession]);

  const can = useCallback(
    (perm: AdminPermission) => hasPermission(session, perm),
    [session]
  );

  const setCustomRange = useCallback((from: string, to: string) => {
    setCustomFrom(from);
    setCustomTo(to);
    setRange("custom");
  }, []);

  const rangeQuery =
    range === "custom" && customFrom && customTo
      ? `range=custom&from=${encodeURIComponent(customFrom)}&to=${encodeURIComponent(customTo)}`
      : `range=${encodeURIComponent(range)}`;

  const logout = useCallback(async () => {
    await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {});
    setSession(null);
    router.replace("/admin/login");
  }, [router]);

  return (
    <AdminContext.Provider
      value={{
        session,
        loading,
        can,
        range,
        setRange,
        customFrom,
        customTo,
        setCustomRange,
        rangeQuery,
        toast,
        logout,
        refreshSession,
      }}
    >
      {children}
      {/* Toast viewport */}
      <div className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border bg-white shadow-lg text-xs font-medium text-[#17211D] ${
              t.kind === "success"
                ? "border-[#16A36A]/30"
                : t.kind === "error"
                ? "border-[#DC4C4C]/30"
                : t.kind === "warning"
                ? "border-[#E9A23B]/40"
                : "border-[#E7ECE8]"
            }`}
          >
            {t.kind === "success" && <CheckCircle2 className="w-4 h-4 text-[#16A36A] shrink-0" />}
            {t.kind === "error" && <XCircle className="w-4 h-4 text-[#DC4C4C] shrink-0" />}
            {t.kind === "warning" && <AlertTriangle className="w-4 h-4 text-[#E9A23B] shrink-0" />}
            <span className="flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))}
              className="text-[#748078] hover:text-[#17211D]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used inside AdminProvider");
  return ctx;
}
