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

export async function GET(request) {
  const appOrigin = getPublicAppOrigin(request);

  if (!isCognitoConfigured()) {
    return NextResponse.redirect(new URL("/sign-in?error=cognito_not_configured", appOrigin));
  }

  try {
    const searchParams = request.nextUrl.searchParams;
    const rawProvider = searchParams.get("provider");
    const rawScreen = searchParams.get("screen");
    const rawReturnTo = searchParams.get("returnTo") || searchParams.get("callbackUrl") || "/";

    const provider = rawProvider?.toLowerCase() === "google" ? "Google" : null;
    const screenHint = rawScreen?.toLowerCase() === "signup" ? "signup" : null;
    const returnTo = sanitizeReturnTo(rawReturnTo);

    const { authorizationUrl, sealedTx, txMaxAgeSeconds } =
      await createCognitoAuthorizationRequest({
        provider,
        screenHint,
        returnTo,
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
    console.error("Failed to initiate Cognito login:", error?.message || error);
    return NextResponse.redirect(new URL("/sign-in?error=login_init_failed", appOrigin));
  }
}
