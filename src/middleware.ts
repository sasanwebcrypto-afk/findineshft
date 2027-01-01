import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/sessionCookie";
import { verifyAdminSession } from "@/lib/adminSession";

export async function middleware(req: NextRequest) {
  const host = (req.headers.get("host") || req.nextUrl.hostname || "").toLowerCase();
  const canonicalBase =
    process.env.NEXT_PUBLIC_SITE_URL || "https://findine-two.vercel.app";
  const canonicalHost = (() => {
    try {
      return new URL(canonicalBase).host.toLowerCase();
    } catch {
      return "findine-two.vercel.app";
    }
  })();
  // Redirect ephemeral Vercel preview URLs matching `findine-<hash>-<team>.vercel.app` to canonical host
  if (
    host.endsWith(".vercel.app") &&
    host !== canonicalHost &&
    /^findine-[a-z0-9]+-[a-z0-9-]+\.vercel\.app$/.test(host)
  ) {
    const canonicalUrl = new URL(
      req.nextUrl.pathname + req.nextUrl.search,
      canonicalBase
    );
    return NextResponse.redirect(canonicalUrl, 308);
  }

  const { pathname, searchParams } = req.nextUrl;

  if (
    (pathname === "/admin" || pathname.startsWith("/admin/")) &&
    pathname !== "/admin/login"
  ) {
    const adminToken = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const validAdmin = await verifyAdminSession(adminToken);
    if (!validAdmin) {
      const loginUrl = new URL("/admin/login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    const sessionToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const validUser = await verifySessionToken(sessionToken);

    const adminCookie = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const validAdmin = await verifyAdminSession(adminCookie);
    const canImpersonate = Boolean(
      searchParams.get("impersonate") &&
        validAdmin &&
        (validAdmin.role === "super_admin" ||
          validAdmin.permissions.includes("tenants:manage"))
    );

    if (!validUser && !canImpersonate) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Server-side waiter restriction: waiters can only access /dashboard/pos
    if (
      validUser &&
      !canImpersonate &&
      validUser.role?.toLowerCase() === "waiter" &&
      pathname !== "/dashboard/pos" &&
      !pathname.startsWith("/dashboard/pos/")
    ) {
      // Allow DashboardShell to render the Access Controlled screen for waiter routes
      // while keeping API mutations strictly blocked server-side by role.
    }
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-findine-pathname", pathname);
  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
