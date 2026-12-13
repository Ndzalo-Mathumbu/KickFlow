import { NextResponse } from "next/server";
import {
  clearAuthCookiesOnResponse,
  COGNITO_ACCESS_COOKIE,
  COGNITO_REFRESH_COOKIE,
  getCookieOptions,
  isAccessTokenExpiringSoon,
  isCognitoConfigured,
  refreshCognitoSessionTokens,
} from "./app/_lib/cognito";

// Transparently refreshes an expired Cognito access token when a valid HttpOnly refresh cookie exists.
// Authentication and authorization are still strictly enforced inside server actions, API routes, and auth.js.
export async function proxy(request) {
  if (!isCognitoConfigured()) {
    return NextResponse.next();
  }

  const refreshCookie = request.cookies.get(COGNITO_REFRESH_COOKIE)?.value;
  if (!refreshCookie) {
    return NextResponse.next();
  }

  const accessCookie = request.cookies.get(COGNITO_ACCESS_COOKIE)?.value;
  if (accessCookie && !isAccessTokenExpiringSoon(accessCookie)) {
    return NextResponse.next();
  }

  try {
    const refreshed = await refreshCognitoSessionTokens(refreshCookie);
    if (!refreshed) {
      const response = NextResponse.next();
      clearAuthCookiesOnResponse(response);
      return response;
    }

    // Forward the refreshed access token on the request so Server Components see it in the same render pass.
    const requestHeaders = new Headers(request.headers);
    const existingCookies = request.cookies
      .getAll()
      .filter((cookie) => cookie.name !== COGNITO_ACCESS_COOKIE)
      .map((cookie) => `${cookie.name}=${cookie.value}`);
    existingCookies.push(`${COGNITO_ACCESS_COOKIE}=${refreshed.accessToken}`);
    requestHeaders.set("cookie", existingCookies.join("; "));

    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });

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
    console.error("Proxy token refresh failed:", error?.message || error);
    const response = NextResponse.next();
    clearAuthCookiesOnResponse(response);
    return response;
  }
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/cognito/|api/stripe/webhook|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4)$).*)",
  ],
};
