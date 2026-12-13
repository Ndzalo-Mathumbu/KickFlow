"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, LockKeyhole, Mail } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import z from "zod";
import AuthShell from "./AuthShell";
import { AuthPasswordInput, AuthTextInput } from "./AuthFields";
import OtpVerificationModal from "./OtpVerificationModal";
import {
  forgotPasswordFormValidation,
  resetPasswordFormValidation,
} from "../_lib/actions";
import { ErrorAlert, SuccessAlert } from "./Notifications";

const forgotEmailSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

const modalPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one number.")
      .regex(/[^A-Za-z0-9]/, "Include at least one special character."),
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

const ForgotPassword = function () {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [emailError, setEmailError] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Immediate OTP Verification Modal state (no navigation away from /forgot-password)
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordErrors, setPasswordErrors] = useState({});

  const handleRequestCode = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const parsed = forgotEmailSchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message || "Please enter a valid email.");
      return;
    }

    setEmailError("");
    setFormError("");
    setSubmitting(true);

    try {
      const normalizedEmail = parsed.data.email.toLowerCase();
      const formData = new FormData();
      formData.set("email", normalizedEmail);

      const result = await forgotPasswordFormValidation(formData, 0);
      if (!result?.success) {
        const message = result?.message || "Unable to send verification code.";
        setFormError(message);
        ErrorAlert(message);
        return;
      }

      setPendingEmail(result.email || normalizedEmail);
      setNewPassword("");
      setConfirmPassword("");
      setPasswordErrors({});
      setOtpModalOpen(true);
      SuccessAlert(result.message);
    } catch {
      const message = "Unable to request a password reset right now. Please try again.";
      setFormError(message);
      ErrorAlert(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyAndReset = async (code) => {
    const parsed = modalPasswordSchema.safeParse({
      password: newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      const nextErrors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "password");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setPasswordErrors(nextErrors);
      return { ok: false, error: parsed.error.issues[0]?.message || "Check your new password." };
    }

    setPasswordErrors({});
    const formData = new FormData();
    formData.set("email", pendingEmail);
    formData.set("code", code);
    formData.set("newpassword", parsed.data.password);
    formData.set("confirmPassword", parsed.data.confirmPassword);

    const result = await resetPasswordFormValidation(formData);
    if (!result?.success) {
      return { ok: false, error: result?.message || "Unable to reset your password." };
    }

    SuccessAlert("Password updated! Signing you in...");

    // Attempt seamless sign-in with the newly set password; fall back cleanly to /sign-in.
    try {
      const response = await fetch("/api/cognito/password-login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          email: pendingEmail,
          password: parsed.data.password,
          callbackUrl: "/",
        }),
      });
      const loginData = await response.json().catch(() => ({}));
      if (loginData?.ok) {
        setOtpModalOpen(false);
        window.location.assign(loginData.redirectTo || "/");
        return { ok: true };
      }
    } catch {
      // Redirect to sign-in below
    }

    setOtpModalOpen(false);
    router.push("/sign-in");
    return { ok: true };
  };

  const handleResendResetCode = async () => {
    const formData = new FormData();
    formData.set("email", pendingEmail);
    const result = await forgotPasswordFormValidation(formData, 0);
    if (!result?.success) {
      return { ok: false, error: result?.message || "Unable to resend verification code." };
    }
    return { ok: true, message: "A fresh 6-digit reset code was sent to your email." };
  };

  return (
    <>
      <AuthShell
        title="Forgot Password"
        subtitle="Enter your email address and we'll send a 6-digit verification code to reset your password."
        panelKicker="Account Recovery"
        panelHeadline="Regain access without losing your rotation."
        panelSubtext="Reset your password securely with Amazon Cognito while keeping all your existing orders, cart items, and seller history intact."
        showGoogle={false}
        mobileBackHref="/sign-in"
        footer={
          <div className="space-y-2">
            <p>
              Already have a code?{" "}
              <Link
                href={
                  email.trim()
                    ? `/reset-password?email=${encodeURIComponent(email.trim().toLowerCase())}`
                    : "/reset-password"
                }
                className="font-semibold text-violet-300 transition hover:text-violet-200 hover:underline"
              >
                Enter reset code
              </Link>
            </p>
            <p>
              Remembered your password?{" "}
              <Link
                href="/sign-in"
                className="font-semibold text-white transition hover:text-violet-200 hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        }
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs leading-relaxed text-red-200"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleRequestCode} noValidate className="space-y-4">
          <AuthTextInput
            id="forgot-email"
            name="email"
            type="email"
            label="Your email"
            placeholder="you@example.com"
            autoComplete="email"
            icon={Mail}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError("");
              if (formError) setFormError("");
            }}
            error={emailError}
            disabled={submitting}
          />

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-(--color-brand) px-6 text-sm font-semibold text-white shadow-[0_12px_30px_-10px_rgba(124,58,237,0.8)] transition hover:bg-(--color-brand-hover) active:bg-(--color-brand-active) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-brand) disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            <span>{submitting ? "Sending code..." : "Send Verification Code"}</span>
          </button>
        </form>
      </AuthShell>

      <OtpVerificationModal
        open={otpModalOpen}
        email={pendingEmail}
        title="Verification Code"
        ctaLabel="Verify & Reset Password"
        submittingLabel="Resetting password..."
        onVerify={handleVerifyAndReset}
        onResend={handleResendResetCode}
        onClose={() => setOtpModalOpen(false)}
        extraFields={
          <div className="space-y-3 pt-1">
            <AuthPasswordInput
              id="modal-new-password"
              name="newpassword"
              label="New password"
              placeholder="Create a new password"
              autoComplete="new-password"
              icon={LockKeyhole}
              blockCopyCut
              hint="8+ chars with uppercase, lowercase, number, and symbol."
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (passwordErrors.password) {
                  setPasswordErrors((prev) => ({ ...prev, password: "" }));
                }
              }}
              error={passwordErrors.password}
            />
            <AuthPasswordInput
              id="modal-confirm-password"
              name="confirmPassword"
              label="Confirm new password"
              placeholder="Re-enter your new password"
              autoComplete="new-password"
              icon={LockKeyhole}
              blockCopyCut
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (passwordErrors.confirmPassword) {
                  setPasswordErrors((prev) => ({ ...prev, confirmPassword: "" }));
                }
              }}
              error={passwordErrors.confirmPassword}
            />
          </div>
        }
      />
    </>
  );
};

export default ForgotPassword;
