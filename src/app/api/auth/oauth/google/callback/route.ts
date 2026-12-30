import { NextResponse, type NextRequest } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import {
  authenticateWithGoogleCode,
  getGoogleCallbackUrl,
  OAUTH_STATE_COOKIE_NAME,
  verifyOAuthStateCookie,
} from "@/lib/google-oauth";
import { getSafeRedirectPath } from "@/lib/redirect";

function redirectWithClearedState(url: URL): NextResponse {
  const response = NextResponse.redirect(url);
  response.cookies.set(OAUTH_STATE_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const oauthError = searchParams.get("error");

  if (oauthError) {
    return redirectWithClearedState(
      new URL("/login?error=oauth_cancelled", request.url)
    );
  }

  const code = searchParams.get("code");
  const incomingState = searchParams.get("state");
  const cookieValue = request.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value;

  const stateCheck = verifyOAuthStateCookie(cookieValue, incomingState);
  if (!stateCheck.ok || !code) {
    return redirectWithClearedState(
      new URL("/login?error=oauth_state", request.url)
    );
  }

  try {
    const redirectUri = getGoogleCallbackUrl(request.url);
    const result = await authenticateWithGoogleCode(code, redirectUri);

    if (!result.ok) {
      console.error("[Google OAuth Callback] result failed:", result.status, result.error);
      const errorCode =
        result.status === 403 ? "oauth_unverified" : "oauth_failed";
      return redirectWithClearedState(
        new URL(`/login?error=${errorCode}`, request.url)
      );
    }

    if (result.user.is_active === false) {
      return redirectWithClearedState(
        new URL("/login?error=account_inactive", request.url)
      );
    }

    await setSessionCookie(result.user);
    const safeNext = result.user.onboarding_completed
      ? getSafeRedirectPath(stateCheck.next, "/")
      : "/onboarding";
    return redirectWithClearedState(new URL(safeNext, request.url));
  } catch (err) {
    console.error("[Google OAuth Callback] unexpected error:", err);
    return redirectWithClearedState(
      new URL("/login?error=oauth_failed", request.url)
    );
  }
}
