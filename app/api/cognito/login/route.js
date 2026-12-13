import { NextResponse } from "next/server";
import {
  COGNITO_TX_COOKIE,
  createCognitoAuthorizationRequest,
  getCookieOptions,
  getPublicAppOrigin,
  isCognitoConfigured,
  sanitizeReturnTo,
} from "@/app/_lib/cognito";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Initiates federated Google OAuth 2.0 Authorization Code + PKCE through Amazon Cognito,
// always passing identity_provider=Google so customers go straight to Google and never see
// Cognito's Managed Login UI. Email/password flows use KickFlow's own /sign-in and /sign-up pages.
export async function GET(request) {
  const appOrigin = getPublicAppOrigin(request);
  const searchParams = request.nextUrl.searchParams;
  const rawProvider = searchParams.get("provider");
  const rawScreen = searchParams.get("screen");
  const returnTo = sanitizeReturnTo(
    searchParams.get("returnTo") || searchParams.get("callbackUrl") || "/",
  );

  // Never redirect customers to Amazon Cognito Managed Login for email/password auth.
  if (rawProvider?.toLowerCase() !== "google") {
    const localAuthPath = rawScreen?.toLowerCase() === "signup" ? "/sign-up" : "/sign-in";
    const destination = new URL(localAuthPath, appOrigin);
    if (returnTo !== "/") {
      destination.searchParams.set("callbackUrl", returnTo);
    }
    return NextResponse.redirect(destination);
  }

  if (!isCognitoConfigured()) {
    return NextResponse.redirect(new URL("/sign-in?error=cognito_not_configured", appOrigin));
  }

  try {
    const useBasicScope = searchParams.get("scopeFallback") === "1";
    const { authorizationUrl, sealedTx, txMaxAgeSeconds } =
      await createCognitoAuthorizationRequest({
        provider: "Google",
        returnTo,
        scopeOverride: useBasicScope ? "openid email" : null,
      });

    const response = NextResponse.redirect(authorizationUrl);
    response.cookies.set(
      COGNITO_TX_COOKIE,
      sealedTx,
      getCookieOptions({ maxAge: txMaxAgeSeconds, path: "/api/cognito" }),
    );
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    console.error("Failed to initiate Google federation via Cognito:", error?.message || error);
    return NextResponse.redirect(new URL("/sign-in?error=login_init_failed", appOrigin));
  }
}
