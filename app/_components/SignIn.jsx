"use client";
import Image from "next/image";
import Link from "next/link";
import React, { useEffect, useRef } from "react";
import { KeyRound, LogIn } from "lucide-react";
import { useSearchParams } from "next/navigation";
import googleImage from "../../public/googleImage.png";
import { ErrorAlert } from "./Notifications";

const AUTH_ERROR_MESSAGES = {
  access_denied: "Sign-in was cancelled. Please try again whenever you're ready.",
  email_not_verified:
    "Please verify your email address before signing in to KickFlow.",
  unverified_legacy_account:
    "An unverified legacy account exists for this email. Please contact support to verify ownership before signing in.",
  session_state_missing:
    "Your sign-in session could not be verified. Please start sign-in again.",
  session_state_expired:
    "Your sign-in session expired. Please try signing in again.",
  cognito_not_configured:
    "Authentication service is temporarily unavailable. Please try again shortly.",
  login_init_failed:
    "Unable to start sign-in right now. Please try again.",
  auth_failed:
    "We couldn't complete sign-in. Please try again.",
};

function sanitizeCallbackPath(raw) {
  if (typeof raw !== "string") return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/";
  }
  return trimmed;
}

const SignInForm = function () {
  const toastShown = useRef(false);
  const searchParams = useSearchParams();
  const errorCode = searchParams.get("error");
  const callbackUrl = sanitizeCallbackPath(
    searchParams.get("callbackUrl") || searchParams.get("returnTo") || "/",
  );

  const errorMessage = errorCode
    ? AUTH_ERROR_MESSAGES[errorCode] || AUTH_ERROR_MESSAGES.auth_failed
    : null;

  useEffect(() => {
    if (errorMessage && !toastShown.current) {
      toastShown.current = true;
      ErrorAlert(errorMessage);
    }
  }, [errorMessage]);

  const encodedReturn = encodeURIComponent(callbackUrl);
  const emailLoginHref = `/api/cognito/login?callbackUrl=${encodedReturn}`;
  const googleLoginHref = `/api/cognito/login?provider=Google&callbackUrl=${encodedReturn}`;

  return (
    <div className="w-80 rounded-xl bg-gray-900 p-8 text-gray-100 mx-auto my-auto">
      <p className="text-center text-2xl font-bold">Sign In</p>
      <p className="mt-2 text-center text-xs text-gray-400">
        Sign in securely with Amazon Cognito to access your KickFlow cart, orders, and wishlist.
      </p>

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200"
        >
          {errorMessage}
        </div>
      )}

      <div className="mt-6 space-y-3">
        <a
          href={emailLoginHref}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-purple-400 py-3 font-semibold text-gray-900 hover:bg-purple-300 transition"
        >
          <LogIn className="w-4 h-4" aria-hidden="true" />
          Sign in with Email
        </a>

        <div className="flex justify-end text-xs text-gray-400">
          <Link
            href="/forgot-password"
            className="text-gray-100 hover:underline hover:decoration-purple-400"
          >
            Forgot Password?
          </Link>
        </div>
      </div>

      <div className="flex items-center pt-4">
        <div className="h-px flex-1 bg-gray-700"></div>
        <p className="px-3 text-sm text-gray-400">Continue with Google</p>
        <div className="h-px flex-1 bg-gray-700"></div>
      </div>

      <div className="flex justify-center mt-4 gap-2">
        <a
          href={googleLoginHref}
          aria-label="Log in with Google"
          className="rounded-md border border-gray-700 bg-gray-950/60 px-4 py-2.5 flex items-center gap-3 hover:border-purple-400 transition"
        >
          <Image
            className="rounded-full"
            quality={100}
            alt="Google icon"
            src={googleImage}
            width={24}
            height={24}
          />
          <span className="text-sm font-medium text-gray-100">Google</span>
        </a>
      </div>

      <div className="mt-5 rounded-lg border border-purple-400/25 bg-purple-500/10 p-3 text-xs text-gray-300">
        <div className="flex items-center gap-1.5 font-semibold text-purple-300">
          <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Existing KickFlow member?</span>
        </div>
        <p className="mt-1 leading-relaxed text-gray-400">
          We upgraded account security. Reset your password once to keep your existing orders, cart, and seller history.
        </p>
        <Link
          href="/forgot-password"
          className="mt-2 inline-block font-medium text-purple-300 hover:underline"
        >
          Reset your password &rarr;
        </Link>
      </div>

      <p className="text-center text-xs text-gray-400 mt-4">
        Don&apos;t have an account?{" "}
        <Link
          href="/sign-up"
          className="text-gray-100 hover:underline hover:decoration-purple-400"
        >
          Sign up
        </Link>
      </p>
    </div>
  );
};

export default SignInForm;
