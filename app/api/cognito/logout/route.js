import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  buildCognitoLogoutUrl,
  clearAuthCookiesOnResponse,
  COGNITO_REFRESH_COOKIE,
  getPublicAppOrigin,
  isCognitoConfigured,
  isSameOriginRequest,
  revokeCognitoRefreshToken,
} from "@/app/_lib/cognito";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }

  const cookieStore = await cookies();
  const refreshCookie = cookieStore.get(COGNITO_REFRESH_COOKIE)?.value;

  if (refreshCookie && isCognitoConfigured()) {
    await revokeCognitoRefreshToken(refreshCookie);
  }

  const logoutUrl = isCognitoConfigured()
    ? buildCognitoLogoutUrl()
    : getPublicAppOrigin(request);

  const wantsJson = request.headers.get("accept")?.includes("application/json");
  const response = wantsJson
    ? NextResponse.json({ ok: true, logoutUrl }, { status: 200 })
    : NextResponse.redirect(logoutUrl, { status: 303 });

  clearAuthCookiesOnResponse(response);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
