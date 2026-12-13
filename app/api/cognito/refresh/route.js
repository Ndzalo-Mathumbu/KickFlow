import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  clearAuthCookiesOnResponse,
  COGNITO_ACCESS_COOKIE,
  COGNITO_REFRESH_COOKIE,
  getCookieOptions,
  isCognitoConfigured,
  isSameOriginRequest,
  refreshCognitoSessionTokens,
} from "@/app/_lib/cognito";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ ok: false, error: "Forbidden origin" }, { status: 403 });
  }

  if (!isCognitoConfigured()) {
    return NextResponse.json({ ok: false, error: "Cognito is not configured." }, { status: 503 });
  }

  const cookieStore = await cookies();
  const refreshCookie = cookieStore.get(COGNITO_REFRESH_COOKIE)?.value;
  if (!refreshCookie) {
    return NextResponse.json({ ok: false, error: "No refresh token available." }, { status: 401 });
  }

  try {
    const refreshed = await refreshCognitoSessionTokens(refreshCookie);
    if (!refreshed) {
      const failed = NextResponse.json(
        { ok: false, error: "Session expired. Please sign in again." },
        { status: 401 },
      );
      clearAuthCookiesOnResponse(failed);
      return failed;
    }

    const response = NextResponse.json(
      { ok: true },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
    response.cookies.set(
      COGNITO_ACCESS_COOKIE,
      refreshed.accessToken,
      getCookieOptions({ maxAge: refreshed.accessMaxAge, path: "/" }),
    );
    if (refreshed.sealedRefreshToken) {
      response.cookies.set(
        COGNITO_REFRESH_COOKIE,
        refreshed.sealedRefreshToken,
        getCookieOptions({ maxAge: 60 * 60 * 24 * 30, path: "/" }),
      );
    }
    return response;
  } catch (error) {
    console.error("Cognito session refresh failed:", error?.message || error);
    const failed = NextResponse.json(
      { ok: false, error: "Unable to refresh session." },
      { status: 401 },
    );
    clearAuthCookiesOnResponse(failed);
    return failed;
  }
}
