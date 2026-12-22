import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/sessionCookie";

export async function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;

  if (pathname.startsWith("/dashboard")) {
    const sessionToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const validUser = await verifySessionToken(sessionToken);

    const adminCookie = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const isImpersonating = Boolean(searchParams.get("impersonate") && adminCookie);

    if (!validUser && !isImpersonating && !adminCookie) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard", "/dashboard/:path*"],
};
