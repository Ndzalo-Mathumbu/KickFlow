"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { KeyRound, Loader2, LockKeyhole, Mail } from "lucide-react";
import { useSearchParams } from "next/navigation";
import z from "zod";
import AuthShell from "./AuthShell";
import { AuthPasswordInput, AuthTextInput } from "./AuthFields";
import OtpVerificationModal from "./OtpVerificationModal";
import {
  confirmSignUpWithCognito,
  resendSignUpCodeWithCognito,
} from "../_lib/actions";
import { ErrorAlert, SuccessAlert } from "./Notifications";

const AUTH_ERROR_MESSAGES = {
  access_denied: "Sign-in was cancelled. Please try again whenever you're ready.",
  email_not_verified: "Please verify your email address before signing in to KickFlow.",
  unverified_legacy_account:
    "An unverified legacy account exists for this email. Please contact support to verify ownership before signing in.",
  session_state_missing:
    "Your sign-in session could not be verified. Please try signing in again.",
  session_state_expired: "Your sign-in session expired. Please try signing in again.",
  cognito_not_configured:
    "Authentication service is temporarily unavailable. Please try again shortly.",
  login_init_failed: "Unable to start sign-in right now. Please try again.",
  auth_failed: "We couldn't complete sign-in. Please try again.",
};

const signInSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
});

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

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [needsPasswordReset, setNeedsPasswordReset] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // OTP modal state when an unconfirmed user tries to sign in
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");

  const callbackErrorMessage = errorCode
    ? AUTH_ERROR_MESSAGES[errorCode] || AUTH_ERROR_MESSAGES.auth_failed
    : "";

  useEffect(() => {
    if (callbackErrorMessage && !toastShown.current) {
      toastShown.current = true;
      ErrorAlert(callbackErrorMessage);
    }
  }, [callbackErrorMessage]);

  const executePasswordLogin = async (loginEmail, loginPassword) => {
    const response = await fetch("/api/cognito/password-login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        email: loginEmail,
        password: loginPassword,
        callbackUrl,
      }),
    });

    const data = await response.json().catch(() => ({}));
    return { response, data };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      setFormError("");
      return;
    }

    setFieldErrors({});
    setFormError("");
    setNeedsPasswordReset(false);
    setSubmitting(true);

    try {
      const normalizedEmail = parsed.data.email.toLowerCase();
      const { data } = await executePasswordLogin(normalizedEmail, parsed.data.password);

      if (data?.ok) {
        SuccessAlert("Welcome back to KickFlow!");
        window.location.assign(data.redirectTo || callbackUrl);
        return;
      }

      if (data?.code === "USER_NOT_CONFIRMED") {
        setPendingEmail(data.email || normalizedEmail);
        setOtpModalOpen(true);
        SuccessAlert("Verification code sent! Check your email.");
        return;
      }

      if (data?.code === "PASSWORD_RESET_REQUIRED") {
        setNeedsPasswordReset(true);
        setFormError(data.error || "Please reset your password to activate your account.");
        return;
      }

      const message = data?.error || "Incorrect email or password. Please try again.";
      setFormError(message);
      ErrorAlert(message);
    } catch {
      const message = "Unable to sign in right now. Please try again.";
      setFormError(message);
      ErrorAlert(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyUnconfirmedAccount = async (code) => {
    const confirmResult = await confirmSignUpWithCognito(pendingEmail, code);
    if (!confirmResult?.success) {
      return { ok: false, error: confirmResult?.message || "Invalid verification code." };
    }

    SuccessAlert("Email verified! Signing you in...");
    const { data } = await executePasswordLogin(pendingEmail, password);
    if (data?.ok) {
      setOtpModalOpen(false);
      window.location.assign(data.redirectTo || callbackUrl);
      return { ok: true };
    }

    setOtpModalOpen(false);
    return { ok: true };
  };

  const handleResendCode = async () => {
    const result = await resendSignUpCodeWithCognito(pendingEmail);
    if (!result?.success) {
      return { ok: false, error: result?.message || "Unable to resend verification code." };
    }
    return { ok: true, message: result.message };
  };

  const googleLoginHref = `/api/cognito/login?provider=Google&callbackUrl=${encodeURIComponent(callbackUrl)}`;
  const activeAlert = formError || callbackErrorMessage;

  return (
    <>
      <AuthShell
        title="Welcome Back"
        subtitle="Sign in to access your sneaker cart, wishlist, and order history."
        panelKicker="KickFlow Marketplace"
        panelHeadline="Step back into verified sneaker drops."
        panelSubtext="Track your orders, message independent sellers directly, and check out across multiple stores in one place."
        showGoogle
        googleHref={googleLoginHref}
        googleLabel="Continue with Google"
        mobileBackHref="/"
        footer={
          <p>
            Don&apos;t have an account?{" "}
            <Link
              href="/sign-up"
              className="font-semibold text-violet-300 transition hover:text-violet-200 hover:underline"
            >
              Sign up
            </Link>
          </p>
        }
      >
        {activeAlert && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs leading-relaxed text-red-200"
          >
            <p>{activeAlert}</p>
            {needsPasswordReset && (
              <Link
                href={`/forgot-password?email=${encodeURIComponent(email.trim().toLowerCase())}`}
                className="mt-1.5 inline-block font-semibold text-violet-300 hover:underline"
              >
                Reset password now &rarr;
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <AuthTextInput
            id="signin-email"
            name="email"
            type="email"
            label="Your email"
            placeholder="you@example.com"
            autoComplete="email"
            icon={Mail}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: "" }));
              if (formError) setFormError("");
            }}
            error={fieldErrors.email}
            disabled={submitting}
          />

          <AuthPasswordInput
            id="signin-password"
            name="password"
            label="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            icon={LockKeyhole}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: "" }));
              if (formError) setFormError("");
            }}
            error={fieldErrors.password}
            disabled={submitting}
          />

          <div className="flex items-center justify-between pt-0.5 text-xs">
            <span className="inline-flex items-center gap-1.5 text-(--color-text-muted)">
              <KeyRound className="size-3.5 text-violet-400" aria-hidden="true" />
              <span>Migrated member?</span>
            </span>
            <Link
              href="/forgot-password"
              className="font-medium text-violet-300 transition hover:text-violet-200 hover:underline"
            >
              Forgot Password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-(--color-brand) px-6 text-sm font-semibold text-white shadow-[0_12px_30px_-10px_rgba(124,58,237,0.8)] transition hover:bg-(--color-brand-hover) active:bg-(--color-brand-active) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-brand) disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            <span>{submitting ? "Signing in..." : "Sign In"}</span>
          </button>
        </form>
      </AuthShell>

      <OtpVerificationModal
        open={otpModalOpen}
        email={pendingEmail}
        title="Verification Code"
        ctaLabel="Verify Account"
        submittingLabel="Verifying..."
        onVerify={handleVerifyUnconfirmedAccount}
        onResend={handleResendCode}
        onClose={() => setOtpModalOpen(false)}
      />
    </>
  );
};

export default SignInForm;
