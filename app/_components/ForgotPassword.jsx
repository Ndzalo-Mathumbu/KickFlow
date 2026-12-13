"use client";
import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { forgotPasswordFormValidation } from "../_lib/actions";
import { ErrorAlert, SuccessAlert } from "./Notifications";

const ForgotPassword = function () {
  const router = useRouter();
  const [remainingSec, setRemainingSec] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [sentEmail, setSentEmail] = useState("");
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startTimer = function () {
    if (timerRef.current) clearInterval(timerRef.current);
    setRemainingSec(60);
    timerRef.current = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          timerRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const minutes = Math.floor(remainingSec / 60);
  const seconds = remainingSec % 60;
  const formatted = `${minutes}:${String(seconds).padStart(2, "0")}`;

  const handleSubmit = async function (e) {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    try {
      const formData = new FormData(e.currentTarget);
      const result = await forgotPasswordFormValidation(formData, remainingSec);
      if (!result?.success) {
        ErrorAlert(result?.message || "Unable to send password reset code.");
        return;
      }

      const email = result.email || String(formData.get("email") || "").trim().toLowerCase();
      setSentEmail(email);
      SuccessAlert(result.message);
      startTimer();
    } catch {
      ErrorAlert("Unable to request a password reset right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-80 rounded-xl bg-gray-900 p-8 text-gray-100 mx-auto my-auto">
      <p className="text-center text-2xl font-bold">Reset Password</p>
      <p className="mt-2 text-center text-xs text-gray-400">
        Enter your account email and we&apos;ll send a 6-digit verification code to set a new password.
      </p>

      <form className="mt-6" onSubmit={handleSubmit}>
        <div className="flex cols-3 gap-3">
          <div className="mt-1 text-sm w-full">
            <label htmlFor="email" className="block text-gray-400 mb-1">
              Email
            </label>

            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
              <input
                type="email"
                id="email"
                name="email"
                required
                autoComplete="email"
                className="w-full rounded-md border border-gray-700 bg-gray-900 px-10 py-3 text-gray-100 outline-none focus:border-purple-400"
                placeholder="Email"
              />
            </div>
          </div>
        </div>

        <p className="text-[13px] text-gray-500 mt-3">
          {remainingSec > 0 ? `Resend available in ${formatted}` : "Ready to send code"}
        </p>

        <button
          type="submit"
          disabled={submitting || remainingSec > 0}
          className="w-full rounded-md bg-purple-400 py-3 font-semibold mt-3 text-gray-900 hover:bg-purple-300 transition disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {submitting ? "Sending code..." : "Send reset code"}
        </button>
      </form>

      {sentEmail && (
        <button
          type="button"
          onClick={() => router.push(`/reset-password?email=${encodeURIComponent(sentEmail)}`)}
          className="w-full rounded-md border border-purple-400/50 py-2.5 text-sm font-medium mt-3 text-purple-300 hover:bg-purple-400/10 transition"
        >
          Enter verification code &rarr;
        </button>
      )}

      <div className="mt-4 flex items-center justify-between text-xs text-gray-400">
        <Link
          href="/reset-password"
          className="text-gray-300 hover:underline hover:decoration-purple-400"
        >
          Already have a code?
        </Link>
        <Link
          href="/sign-in"
          className="text-gray-100 hover:underline hover:decoration-purple-400"
        >
          Back to Sign in
        </Link>
      </div>
    </div>
  );
};

export default ForgotPassword;
