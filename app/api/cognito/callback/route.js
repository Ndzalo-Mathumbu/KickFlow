import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  clearAuthCookiesOnResponse,
  COGNITO_TX_COOKIE,
  exchangeCognitoAuthorizationCode,
  fetchCognitoUserInfo,
  getCookieOptions,
  getPublicAppOrigin,
  isCognitoConfigured,
  sanitizeReturnTo,
  setAuthCookiesOnResponse,
  unsealCookiePayload,
} from "@/app/_lib/cognito";
import { resolveAndLinkCognitoUser } from "@/app/_lib/cognito-user-link";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function redirectWithAuthError(appOrigin, errorCode) {
  const url = new URL("/sign-in", appOrigin);
  url.searchParams.set("error", errorCode);
  const response = NextResponse.redirect(url);
  response.cookies.set(
    COGNITO_TX_COOKIE,
    "",
    getCookieOptions({ maxAge: 0, path: "/api/cognito" }),
  );
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function GET(request) {
  const appOrigin = getPublicAppOrigin(request);

  if (!isCognitoConfigured()) {
    return redirectWithAuthError(appOrigin, "cognito_not_configured");
  }

  const searchParams = request.nextUrl.searchParams;
  const oauthError = searchParams.get("error");
  const cookieStore = await cookies();
  const sealedTx = cookieStore.get(COGNITO_TX_COOKIE)?.value;

  if (oauthError) {
    // If Cognito rejected `profile` scope (not yet enabled on App Client), transparently retry
    // with `openid email` once so Google login still succeeds without blocking the user.
    if (oauthError === "invalid_scope" && sealedTx) {
      const tx = unsealCookiePayload(sealedTx);
      if (tx?.provider === "Google" && String(tx?.requestedScope || "").includes("profile")) {
        const retryUrl = new URL("/api/cognito/login", appOrigin);
        retryUrl.searchParams.set("provider", "Google");
        retryUrl.searchParams.set("scopeFallback", "1");
        const safeReturn = sanitizeReturnTo(tx.returnTo || "/");
        if (safeReturn !== "/") retryUrl.searchParams.set("callbackUrl", safeReturn);
        return NextResponse.redirect(retryUrl);
      }
    }

    console.error(
      "Cognito authorization returned error:",
      oauthError,
      searchParams.get("error_description") || "",
    );
    return redirectWithAuthError(appOrigin, oauthError);
  }

  if (!sealedTx) {
    return redirectWithAuthError(appOrigin, "session_state_missing");
  }

  try {
    const exchanged = await exchangeCognitoAuthorizationCode(
      request.nextUrl.search,
      sealedTx,
    );

    let mergedClaims = { ...exchanged.verifiedIdToken };
    if (!mergedClaims.picture || !mergedClaims.name) {
      const userInfo = await fetchCognitoUserInfo(
        exchanged.accessToken,
        exchanged.verifiedIdToken.sub,
      );
      if (userInfo) {
        mergedClaims = {
          ...mergedClaims,
          ...(userInfo.name && !mergedClaims.name ? { name: userInfo.name } : {}),
          ...(userInfo.given_name && !mergedClaims.given_name
            ? { given_name: userInfo.given_name }
            : {}),
          ...(userInfo.family_name && !mergedClaims.family_name
            ? { family_name: userInfo.family_name }
            : {}),
          ...(userInfo.picture && !mergedClaims.picture ? { picture: userInfo.picture } : {}),
        };
      }
    }

    await resolveAndLinkCognitoUser(mergedClaims);

    const destination = new URL(exchanged.returnTo, appOrigin);
    const response = NextResponse.redirect(destination);
    setAuthCookiesOnResponse(response, {
      accessToken: exchanged.accessToken,
      accessMaxAge: exchanged.accessMaxAge,
      refreshToken: exchanged.refreshToken,
    });
    response.cookies.set(
      COGNITO_TX_COOKIE,
      "",
      getCookieOptions({ maxAge: 0, path: "/api/cognito" }),
    );
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    const code = error?.code || "callback_failed";
    console.error("Cognito OAuth callback failed:", code, error?.message || error);

    let mappedError = "auth_failed";
    if (code === "EMAIL_NOT_VERIFIED") {
      mappedError = "email_not_verified";
    } else if (code === "UNVERIFIED_EXISTING_ACCOUNT") {
      mappedError = "unverified_legacy_account";
    } else if (code === "OAUTH_TX_INVALID" || code === "OAUTH_TX_EXPIRED") {
      mappedError = "session_state_expired";
    }

    const response = redirectWithAuthError(appOrigin, mappedError);
    clearAuthCookiesOnResponse(response);
    return response;
  }
}
