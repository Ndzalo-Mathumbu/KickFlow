"use client";

import React, { useState } from "react";
import { KeyRound, LockKeyhole, Mail } from "lucide-react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { resetPasswordFormValidation } from "../_lib/actions";
import { ErrorAlert, SuccessAlert } from "./Notifications";

const ResetPassword = function () {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") || "";
  const [submitting, setSubmitting] = useState(false);
  const [resetComplete, setResetComplete] = useState(false);

  const handleSubmit = async function (e) {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    try {
      const formData = new FormData(e.currentTarget);
      const result = await resetPasswordFormValidation(formData);
      if (!result?.success) {
        ErrorAlert(result?.message || "Unable to reset your password.");
        return;
      }

      setResetComplete(true);
      SuccessAlert(result.message);
    } catch {
      ErrorAlert("Unable to complete password reset right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-80 rounded-xl bg-gray-900 p-8 text-gray-100 mx-auto my-auto">
      <p className="text-center text-2xl font-bold">New Password</p>
      <p className="mt-2 text-center text-xs text-gray-400">
        Enter the 6-digit verification code sent to your email and choose a new password.
      </p>

      {resetComplete ? (
        <div className="mt-6 space-y-4">
          <p className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-center text-xs text-emerald-200">
            Your KickFlow password has been updated. You can now sign in with your new credentials.
          </p>
          <a
            href="/api/cognito/login"
            className="block w-full rounded-md bg-purple-400 py-3 text-center font-semibold text-gray-900 hover:bg-purple-300 transition"
          >
            Sign in now
          </a>
        </div>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div className="text-sm w-full">
            <label htmlFor="email" className="block text-gray-400 mb-1">
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
              <input
                type="email"
                id="email"
                name="email"
                defaultValue={initialEmail}
                required
                autoComplete="email"
                className="w-full rounded-md border border-gray-700 bg-gray-900 px-10 py-3 text-gray-100 outline-none focus:border-purple-400"
                placeholder="Email"
              />
            </div>
          </div>

          <div className="text-sm w-full">
            <label htmlFor="code" className="block text-gray-400 mb-1">
              Verification Code
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
              <input
                type="text"
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                className="w-full rounded-md border border-gray-700 bg-gray-900 px-10 py-3 text-gray-100 outline-none focus:border-purple-400"
                placeholder="6-digit code"
              />
            </div>
          </div>

          <div className="text-sm w-full">
            <label htmlFor="newpassword" className="block text-gray-400 mb-1">
              New Password
            </label>
            <div className="relative">
              <LockKeyhole className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
              <input
                type="password"
                id="newpassword"
                name="newpassword"
                required
                autoComplete="new-password"
                className="w-full rounded-md border border-gray-700 bg-gray-900 px-10 py-3 text-gray-100 outline-none focus:border-purple-400"
                placeholder="Enter new password"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-gray-500">
              At least 8 characters with uppercase, lowercase, number, and symbol.
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-purple-400 py-3 font-semibold mt-2 text-gray-900 hover:bg-purple-300 transition disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? "Updating password..." : "Reset password"}
          </button>
        </form>
      )}

      <div className="mt-4 flex items-center justify-between text-xs text-gray-400">
        <Link
          href="/forgot-password"
          className="text-gray-300 hover:underline hover:decoration-purple-400"
        >
          Resend code
        </Link>
        <Link
          href="/sign-in"
          className="text-gray-100 hover:underline hover:decoration-purple-400"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
};

export default ResetPassword;
