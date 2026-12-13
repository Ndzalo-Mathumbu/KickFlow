"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, LockKeyhole, Mail } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import z from "zod";
import AuthShell from "./AuthShell";
import { AuthPasswordInput, AuthTextInput } from "./AuthFields";
import { OtpBoxes } from "./OtpVerificationModal";
import {
  forgotPasswordFormValidation,
  resetPasswordFormValidation,
} from "../_lib/actions";
import { ErrorAlert, SuccessAlert } from "./Notifications";

const resetSchema = z
  .object({
    email: z.string().trim().email("Please enter a valid email address."),
    code: z
      .string()
      .regex(/^\d{6}$/, "Please enter the complete 6-digit verification code."),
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

const ResetPassword = function () {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [digits, setDigits] = useState(() => Array(6).fill(""));
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resetComplete, setResetComplete] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resendNote, setResendNote] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const interval = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldown]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const code = digits.join("");
    const parsed = resetSchema.safeParse({
      email,
      code,
      password,
      confirmPassword,
    });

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
    setSubmitting(true);

    try {
      const normalizedEmail = parsed.data.email.toLowerCase();
      const formData = new FormData();
      formData.set("email", normalizedEmail);
      formData.set("code", parsed.data.code);
      formData.set("newpassword", parsed.data.password);
      formData.set("confirmPassword", parsed.data.confirmPassword);

      const result = await resetPasswordFormValidation(formData);
      if (!result?.success) {
        const message = result?.message || "Unable to reset your password.";
        setFormError(message);
        if (result?.fieldErrors) setFieldErrors(result.fieldErrors);
        ErrorAlert(message);
        return;
      }

      setResetComplete(true);
      SuccessAlert(result.message);
    } catch {
      const message = "Unable to complete password reset right now. Please try again.";
      setFormError(message);
      ErrorAlert(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resending || cooldown > 0) return;
    const emailCheck = z.string().trim().email("Enter your email above to resend the code.").safeParse(email);
    if (!emailCheck.success) {
      setFieldErrors((prev) => ({
        ...prev,
        email: emailCheck.error.issues[0]?.message || "Enter a valid email address.",
      }));
      return;
    }

    setResending(true);
    setResendNote("");
    setFormError("");
    try {
      const formData = new FormData();
      formData.set("email", emailCheck.data.toLowerCase());
      const result = await forgotPasswordFormValidation(formData, 0);
      if (!result?.success) {
        setFormError(result?.message || "Unable to resend verification code.");
      } else {
        setResendNote("Fresh 6-digit code sent! Check your inbox.");
        setCooldown(30);
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      title="Reset Password"
      subtitle="Enter the 6-digit verification code sent to your email and set a new password."
      panelKicker="Security Update"
      panelHeadline="Lock in your new KickFlow credentials."
      panelSubtext="Choose a strong password to protect your account, saved addresses, and active marketplace orders."
      showGoogle={false}
      mobileBackHref="/forgot-password"
      footer={
        <p>
          Done resetting?{" "}
          <Link
            href="/sign-in"
            className="font-semibold text-violet-300 transition hover:text-violet-200 hover:underline"
          >
            Back to Sign in
          </Link>
        </p>
      }
    >
      {resetComplete ? (
        <div className="space-y-5 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-300">
            <CheckCircle2 className="size-7" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-white">Password Updated</h2>
            <p className="text-xs leading-relaxed text-(--color-text-muted)">
              Your KickFlow password has been reset. You can now sign in with your new credentials.
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push("/sign-in")}
            className="flex h-12 w-full items-center justify-center rounded-full bg-(--color-brand) px-6 text-sm font-semibold text-white shadow-[0_12px_30px_-10px_rgba(124,58,237,0.8)] transition hover:bg-(--color-brand-hover)"
          >
            Continue to Sign In
          </button>
        </div>
      ) : (
        <>
          {formError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs leading-relaxed text-red-200"
            >
              {formError}
            </div>
          )}

          {resendNote && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300"
            >
              <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              <span>{resendNote}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <AuthTextInput
              id="reset-email"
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
              }}
              error={fieldErrors.email}
              disabled={submitting}
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-(--color-text-secondary)">
                  6-digit verification code
                </span>
                {cooldown > 0 ? (
                  <span className="text-violet-300/80">Resend in {cooldown}s</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resending}
                    className="font-medium text-violet-300 hover:underline disabled:opacity-50"
                  >
                    {resending ? "Sending..." : "Resend code"}
                  </button>
                )}
              </div>
              <OtpBoxes
                digits={digits}
                onChangeDigits={(next) => {
                  setDigits(next);
                  if (fieldErrors.code) setFieldErrors((prev) => ({ ...prev, code: "" }));
                }}
                disabled={submitting}
                hasError={Boolean(fieldErrors.code)}
              />
              {fieldErrors.code && (
                <p role="alert" className="text-center text-xs text-red-400">
                  {fieldErrors.code}
                </p>
              )}
            </div>

            <AuthPasswordInput
              id="reset-password"
              name="newpassword"
              label="New password"
              placeholder="Create a new password"
              autoComplete="new-password"
              icon={LockKeyhole}
              blockCopyCut
              hint="8+ chars with uppercase, lowercase, number, and symbol."
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: "" }));
              }}
              error={fieldErrors.password}
              disabled={submitting}
            />

            <AuthPasswordInput
              id="reset-confirm-password"
              name="confirmPassword"
              label="Confirm new password"
              placeholder="Re-enter your new password"
              autoComplete="new-password"
              icon={LockKeyhole}
              blockCopyCut
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: "" }));
                }
              }}
              error={fieldErrors.confirmPassword}
              disabled={submitting}
            />

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-(--color-brand) px-6 text-sm font-semibold text-white shadow-[0_12px_30px_-10px_rgba(124,58,237,0.8)] transition hover:bg-(--color-brand-hover) active:bg-(--color-brand-active) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-brand) disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              <span>{submitting ? "Updating password..." : "Verify & Reset Password"}</span>
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
};

export default ResetPassword;
