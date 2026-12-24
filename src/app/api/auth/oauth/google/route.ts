import { NextResponse, type NextRequest } from "next/server";
import {
  buildGoogleAuthorizationUrl,
  createOAuthStateValue,
  getGoogleCallbackUrl,
  isGoogleOAuthConfigured,
  OAUTH_STATE_COOKIE_NAME,
} from "@/lib/google-oauth";
import { getSafeRedirectPath } from "@/lib/redirect";

export async function GET(request: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/login?error=oauth_unconfigured", request.url)
    );
  }

  const nextPath = getSafeRedirectPath(request.nextUrl.searchParams.get("next"), "/");
  const { state, cookieValue } = createOAuthStateValue(nextPath);
  const redirectUri = getGoogleCallbackUrl(request.url);
  const authUrl = buildGoogleAuthorizationUrl(state, redirectUri);

  if (!authUrl) {
    return NextResponse.redirect(
      new URL("/login?error=oauth_unconfigured", request.url)
    );
  }

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(OAUTH_STATE_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  return response;
}
