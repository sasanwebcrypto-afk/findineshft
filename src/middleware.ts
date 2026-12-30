import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/sessionCookie";
import { verifyAdminSession } from "@/lib/adminSession";

export async function middleware(req: NextRequest) {
  const host = req.headers.get("host") || req.nextUrl.hostname || "";
  if (host.includes("-sasan7.vercel.app")) {
    const canonicalBase =
      process.env.NEXT_PUBLIC_SITE_URL || "https://findine-two.vercel.app";
    const canonicalUrl = new URL(
      req.nextUrl.pathname + req.nextUrl.search,
      canonicalBase
    );
    return NextResponse.redirect(canonicalUrl, 308);
  }

  const { pathname, searchParams } = req.nextUrl;

  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const adminToken = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const validAdmin = await verifyAdminSession(adminToken);
    if (!validAdmin) {
      const loginUrl = new URL("/admin/login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (pathname.startsWith("/dashboard")) {
    const sessionToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const validUser = await verifySessionToken(sessionToken);

    const adminCookie = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const validAdmin = await verifyAdminSession(adminCookie);
    const isImpersonating = Boolean(searchParams.get("impersonate") && validAdmin);

    if (!validUser && !isImpersonating && !validAdmin) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
