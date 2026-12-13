"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, LockKeyhole, Mail, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import z from "zod";
import AuthShell from "./AuthShell";
import { AuthPasswordInput, AuthTextInput } from "./AuthFields";
import OtpVerificationModal from "./OtpVerificationModal";
import {
  confirmSignUpWithCognito,
  resendSignUpCodeWithCognito,
  signUpWithCognito,
} from "../_lib/actions";
import { ErrorAlert, SuccessAlert } from "./Notifications";

const signUpSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(120, "Full name is too long."),
    email: z.string().trim().email("Please enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one number.")
      .regex(/[^A-Za-z0-9]/, "Include at least one special character."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

const SignUpForm = function () {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Immediate OTP Verification Modal state (no page navigation)
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");

  const signInAfterConfirmation = async (loginEmail, loginPassword) => {
    const response = await fetch("/api/cognito/password-login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        email: loginEmail,
        password: loginPassword,
        callbackUrl: "/",
      }),
    });
    return response.json().catch(() => ({}));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const parsed = signUpSchema.safeParse({
      fullName,
      email,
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
      const formData = new FormData();
      formData.set("fullName", parsed.data.fullName);
      formData.set("email", parsed.data.email.toLowerCase());
      formData.set("password", parsed.data.password);
      formData.set("confirmPassword", parsed.data.confirmPassword);

      const result = await signUpWithCognito(formData);
      if (!result?.success) {
        setFormError(result?.message || "Unable to create your account.");
        if (result?.fieldErrors) setFieldErrors(result.fieldErrors);
        ErrorAlert(result?.message || "Unable to create your account.");
        return;
      }

      if (result.userConfirmed) {
        const loginData = await signInAfterConfirmation(result.email, parsed.data.password);
        if (loginData?.ok) {
          SuccessAlert("Welcome to KickFlow!");
          window.location.assign(loginData.redirectTo || "/");
          return;
        }
        router.push("/sign-in");
        return;
      }

      // Immediately open the OTP verification modal over the Sign Up page.
      setPendingEmail(result.email);
      setOtpModalOpen(true);
      SuccessAlert(result.message || "Verification code sent! Check your email.");
    } catch {
      const message = "Unable to create your account right now. Please try again.";
      setFormError(message);
      ErrorAlert(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (code) => {
    const confirmResult = await confirmSignUpWithCognito(pendingEmail, code);
    if (!confirmResult?.success) {
      return { ok: false, error: confirmResult?.message || "Invalid verification code." };
    }

    SuccessAlert("Account verified! Signing you in...");

    try {
      const loginData = await signInAfterConfirmation(pendingEmail, password);
      if (loginData?.ok) {
        setOtpModalOpen(false);
        window.location.assign(loginData.redirectTo || "/");
        return { ok: true };
      }
    } catch {
      // Fall through to sign-in page if automatic login fails
    }

    setOtpModalOpen(false);
    router.push("/sign-in");
    return { ok: true };
  };

  const handleResendOtp = async () => {
    const result = await resendSignUpCodeWithCognito(pendingEmail);
    if (!result?.success) {
      return { ok: false, error: result?.message || "Unable to resend verification code." };
    }
    return { ok: true, message: result.message };
  };

  return (
    <>
      <AuthShell
        title="Create Account"
        subtitle="Join KickFlow to discover, buy, and sell authentic sneakers."
        panelKicker="Join KickFlow"
        panelHeadline="Your personal hub for verified sneaker heat."
        panelSubtext="Save your favorite pairs, get access to independent sellers, and enjoy multi-seller checkout in one cart."
        showGoogle
        googleHref="/api/cognito/login?provider=Google"
        googleLabel="Continue with Google"
        mobileBackHref="/sign-in"
        footer={
          <p>
            Already have an account?{" "}
            <Link
              href="/sign-in"
              className="font-semibold text-violet-300 transition hover:text-violet-200 hover:underline"
            >
              Sign in
            </Link>
          </p>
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

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <AuthTextInput
            id="signup-name"
            name="fullName"
            type="text"
            label="Full name"
            placeholder="Alex Mokoena"
            autoComplete="name"
            icon={UserRound}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (fieldErrors.fullName) setFieldErrors((prev) => ({ ...prev, fullName: "" }));
            }}
            error={fieldErrors.fullName}
            disabled={submitting}
          />

          <AuthTextInput
            id="signup-email"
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
            id="signup-password"
            name="password"
            label="Password"
            placeholder="Create a strong password"
            autoComplete="new-password"
            icon={LockKeyhole}
            blockCopyCut
            hint="8+ characters with uppercase, lowercase, number, and symbol."
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: "" }));
            }}
            error={fieldErrors.password}
            disabled={submitting}
          />

          <AuthPasswordInput
            id="signup-confirm-password"
            name="confirmPassword"
            label="Confirm password"
            placeholder="Re-enter your password"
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
            className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-(--color-brand) px-6 text-sm font-semibold text-white shadow-[0_12px_30px_-10px_rgba(124,58,237,0.8)] transition hover:bg-(--color-brand-hover) active:bg-(--color-brand-active) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-brand) disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            <span>{submitting ? "Creating account..." : "Get Started"}</span>
          </button>
        </form>
      </AuthShell>

      <OtpVerificationModal
        open={otpModalOpen}
        email={pendingEmail}
        title="Verification Code"
        ctaLabel="Verify Account"
        submittingLabel="Verifying account..."
        onVerify={handleVerifyOtp}
        onResend={handleResendOtp}
        onClose={() => setOtpModalOpen(false)}
      />
    </>
  );
};

export default SignUpForm;
