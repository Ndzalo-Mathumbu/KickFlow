import { NextResponse } from "next/server";
import z from "zod";
import {
  authenticateCognitoUserWithSrp,
  isCognitoConfigured,
  isSameOriginRequest,
  resendCognitoConfirmationCode,
  sanitizeReturnTo,
  setAuthCookiesOnResponse,
} from "@/app/_lib/cognito";
import { resolveAndLinkCognitoUser } from "@/app/_lib/cognito-user-link";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const passwordLoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
  callbackUrl: z.string().optional(),
});

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ ok: false, error: "Forbidden origin." }, { status: 403 });
  }

  if (!isCognitoConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Authentication service is temporarily unavailable." },
      { status: 503 },
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = passwordLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid credentials." },
      { status: 400 },
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const redirectTo = sanitizeReturnTo(parsed.data.callbackUrl || "/");

  try {
    const tokens = await authenticateCognitoUserWithSrp(normalizedEmail, parsed.data.password);
    await resolveAndLinkCognitoUser(tokens.verifiedIdToken);

    const response = NextResponse.json(
      { ok: true, redirectTo },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
    setAuthCookiesOnResponse(response, {
      accessToken: tokens.accessToken,
      accessMaxAge: tokens.accessMaxAge,
      refreshToken: tokens.refreshToken,
    });
    return response;
  } catch (error) {
    const errorName = error?.name || "";
    const errorCode = error?.code || "";

    if (errorName === "UserNotConfirmedException") {
      // Automatically resend the 6-digit OTP so the sign-in screen can immediately open the OTP modal.
      try {
        await resendCognitoConfirmationCode(normalizedEmail);
      } catch (resendError) {
        console.error("Auto-resend confirmation code failed:", resendError?.message || resendError);
      }
      return NextResponse.json(
        {
          ok: false,
          code: "USER_NOT_CONFIRMED",
          email: normalizedEmail,
          error: "Please verify your email address. We sent a fresh 6-digit code to your inbox.",
        },
        { status: 403 },
      );
    }

    if (errorName === "PasswordResetRequiredException") {
      return NextResponse.json(
        {
          ok: false,
          code: "PASSWORD_RESET_REQUIRED",
          email: normalizedEmail,
          error: "Please reset your password to activate your KickFlow account.",
        },
        { status: 403 },
      );
    }

    if (errorCode === "EMAIL_NOT_VERIFIED") {
      return NextResponse.json(
        {
          ok: false,
          code: "EMAIL_NOT_VERIFIED",
          error: "Please verify your email address before signing in.",
        },
        { status: 403 },
      );
    }

    if (errorCode === "UNVERIFIED_EXISTING_ACCOUNT") {
      return NextResponse.json(
        {
          ok: false,
          code: "UNVERIFIED_EXISTING_ACCOUNT",
          error:
            "An unverified legacy account exists for this email. Automatic linking is blocked for security.",
        },
        { status: 403 },
      );
    }

    if (errorName === "NotAuthorizedException" || errorName === "UserNotFoundException") {
      return NextResponse.json(
        { ok: false, error: "Incorrect email or password. Please try again." },
        { status: 401 },
      );
    }

    if (errorName === "TooManyRequestsException" || errorName === "LimitExceededException") {
      return NextResponse.json(
        { ok: false, error: "Too many sign-in attempts. Please wait a moment and try again." },
        { status: 429 },
      );
    }

    console.error("Cognito SRP password login failed:", errorName || errorCode, error?.message || error);
    return NextResponse.json(
      { ok: false, error: "Unable to sign in right now. Please try again." },
      { status: 500 },
    );
  }
}
