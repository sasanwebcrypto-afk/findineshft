import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ADMIN_COOKIE_NAME, SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { verifyAdminSession } from "@/lib/adminSession";
import { reconcileTenantBilling } from "@/lib/saasBillingEngine";
import { normalizeTenantCode } from "@/lib/tenantStateStore";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const hdrs = await headers();
  const pathname = hdrs.get("x-findine-pathname") || "/dashboard";

  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(sessionToken);

  const adminToken = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const adminSession = await verifyAdminSession(adminToken);
  const canAdminImpersonate = Boolean(
    adminSession &&
      (adminSession.role === "super_admin" ||
        adminSession.permissions.includes("tenants:manage"))
  );

  let initialBillingSummary = null;
  if (session?.tenant_code) {
    const code = normalizeTenantCode(session.tenant_code);
    if (code && code !== "FN-000000") {
      initialBillingSummary = await reconcileTenantBilling(code);

      if (initialBillingSummary && !initialBillingSummary.decision.allowed && !canAdminImpersonate) {
        const isBillingRoute =
          pathname === "/dashboard/billing" ||
          pathname.startsWith("/dashboard/billing/");

        // Server-side enforcement: direct URL navigation, refresh, or SSR HTML loads for
        // non-billing pages MUST NOT leak operational dashboard modules when restricted.
        if (!isBillingRoute) {
          if (initialBillingSummary.decision.effective_status === "PAYMENT_DUE") {
            redirect("/dashboard/billing");
          }
          // For ADMIN_BLOCKED or SUSPENDED, also force onto /dashboard/billing or render DashboardShell block gate without children!
          return (
            <DashboardShell initialBillingSummary={initialBillingSummary}>
              <div />
            </DashboardShell>
          );
        }
      }
    }
  }

  return (
    <DashboardShell initialBillingSummary={initialBillingSummary}>
      {children}
    </DashboardShell>
  );
}
