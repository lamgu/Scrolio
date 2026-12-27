import { NextResponse, type NextRequest } from "next/server";
import { canAccessAdmin } from "./lib/rbac";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./lib/session-token";

const PRIVATE_USER_PREFIXES = [
  "/level",
  "/how-to-play",
  "/quests",
  "/activity",
  "/settings",
  "/challenge",
  "/onboarding",
];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow auth endpoints and login/register pages
  if (
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/admin/login" ||
    pathname.startsWith("/api/auth/")
  ) {
    return NextResponse.next();
  }

  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const isAdminApi = pathname.startsWith("/api/admin/");
  const isPrivateUserPage = matchesPrefix(pathname, PRIVATE_USER_PREFIXES);

  if (isAdminPage || isAdminApi || isPrivateUserPage) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySessionToken(token);

    if (!session) {
      if (isAdminApi) {
        return NextResponse.json(
          { error: "Autentikasi admin diperlukan." },
          { status: 401 }
        );
      }
      const loginPath = isAdminPage ? "/admin/login" : "/login";
      const loginUrl = new URL(loginPath, request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if ((isAdminPage || isAdminApi) && !canAccessAdmin(session.role)) {
      if (isAdminApi) {
        return NextResponse.json(
          { error: "Akses ditolak. Akun Anda tidak memiliki role admin." },
          { status: 403 }
        );
      }
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("error", "forbidden");
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
    "/level/:path*",
    "/how-to-play/:path*",
    "/quests/:path*",
    "/activity/:path*",
    "/settings/:path*",
    "/challenge/:path*",
    "/onboarding/:path*",
  ],
};
