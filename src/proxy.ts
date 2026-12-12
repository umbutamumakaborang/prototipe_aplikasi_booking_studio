import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  getSessionSecret,
  sanitizeAdminNextPath,
  verifyAdminSessionToken,
} from "@/lib/admin-auth";

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const sessionToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const sessionSecret = getSessionSecret();
  const isAuthenticated = await verifyAdminSessionToken(
    sessionToken,
    sessionSecret
  );

  if (pathname === "/admin/login") {
    if (isAuthenticated) {
      const nextParam = sanitizeAdminNextPath(
        request.nextUrl.searchParams.get("next")
      );
      return NextResponse.redirect(new URL(nextParam, request.url));
    }
    return NextResponse.next();
  }

  if (!isAuthenticated) {
    const loginUrl = new URL("/admin/login", request.url);
    const requestedPath = `${pathname}${search}`;
    const safeNext = sanitizeAdminNextPath(requestedPath);
    if (safeNext !== "/admin") {
      loginUrl.searchParams.set("next", safeNext);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}
