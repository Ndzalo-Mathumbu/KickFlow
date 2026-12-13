"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, Loader2, ShieldCheck, X } from "lucide-react";
import z from "zod";

const OTP_LENGTH = 6;
const otpCodeSchema = z
  .string()
  .regex(/^\d{6}$/, "Please enter the complete 6-digit verification code.");

export function OtpBoxes({
  digits,
  onChangeDigits,
  disabled = false,
  hasError = false,
  autoFocusFirst = false,
}) {
  const inputRefs = useRef([]);

  useEffect(() => {
    if (autoFocusFirst) {
      const frame = requestAnimationFrame(() => {
        inputRefs.current[0]?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
    return undefined;
  }, [autoFocusFirst]);

  const updateDigit = (index, rawValue) => {
    const cleaned = String(rawValue ?? "").replace(/\D/g, "");
    if (!cleaned) {
      const next = [...digits];
      next[index] = "";
      onChangeDigits(next);
      return;
    }

    if (cleaned.length > 1) {
      const next = [...digits];
      for (let offset = 0; offset < cleaned.length && index + offset < OTP_LENGTH; offset += 1) {
        next[index + offset] = cleaned[offset];
      }
      onChangeDigits(next);
      const focusTarget = Math.min(index + cleaned.length, OTP_LENGTH - 1);
      inputRefs.current[focusTarget]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    onChangeDigits(next);
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, event) => {
    if (event.key === "Backspace") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        onChangeDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        onChangeDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
      event.preventDefault();
      return;
    }

    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
      return;
    }

    if (event.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (event) => {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!pasted) return;
    event.preventDefault();
    const next = Array.from({ length: OTP_LENGTH }, (_, idx) => pasted[idx] || "");
    onChangeDigits(next);
    const focusIndex = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIndex]?.focus();
  };

  return (
    <div
      className="flex items-center justify-center gap-2 sm:gap-2.5"
      onPaste={handlePaste}
      role="group"
      aria-label="6-digit verification code"
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={OTP_LENGTH}
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={`Verification digit ${index + 1}`}
          value={digit}
          disabled={disabled}
          onChange={(e) => updateDigit(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onFocus={(e) => e.currentTarget.select()}
          className={`h-12 w-11 rounded-xl border bg-[#191924] text-center text-lg font-bold text-white outline-none transition sm:h-13 sm:w-12 ${
            hasError
              ? "border-red-500/80 focus:border-red-400 focus:ring-2 focus:ring-red-500/25"
              : digit
                ? "border-(--color-brand)/80 focus:border-(--color-brand-hover) focus:ring-2 focus:ring-(--color-brand)/35"
                : "border-white/[0.14] hover:border-white/[0.25] focus:border-(--color-brand) focus:ring-2 focus:ring-(--color-brand)/35"
          } disabled:cursor-not-allowed disabled:opacity-60`}
        />
      ))}
    </div>
  );
}

function OtpModalContent({
  email,
  title,
  ctaLabel,
  submittingLabel,
  onVerify,
  onResend,
  onClose,
  initialCooldownSeconds,
  extraFields,
}) {
  const prefersReducedMotion = useReducedMotion();
  const [digits, setDigits] = useState(() => Array(OTP_LENGTH).fill(""));
  const [errorMessage, setErrorMessage] = useState("");
  const [resendFeedback, setResendFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(initialCooldownSeconds);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const interval = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldown]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !submitting) {
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [submitting, onClose]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const code = digits.join("");
    const parsed = otpCodeSchema.safeParse(code);
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message || "Enter all 6 digits.");
      return;
    }

    setErrorMessage("");
    setSubmitting(true);
    try {
      const result = await onVerify?.(code);
      if (result && result.ok === false) {
        setErrorMessage(result.error || "Verification failed. Please check your code.");
      }
    } catch (error) {
      setErrorMessage(error?.message || "Verification failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resending || cooldown > 0 || !onResend) return;
    setResending(true);
    setResendFeedback("");
    setErrorMessage("");
    try {
      const result = await onResend();
      if (result?.ok === false) {
        setErrorMessage(result.error || "Unable to resend code right now.");
      } else {
        setResendFeedback(result?.message || "A new verification code was sent to your email.");
        setCooldown(initialCooldownSeconds);
      }
    } catch (error) {
      setErrorMessage(error?.message || "Unable to resend code right now.");
    } finally {
      setResending(false);
    }
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="otp-modal-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 10 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="relative max-h-[92dvh] w-full max-w-[430px] overflow-y-auto custom-scrollbar rounded-3xl border border-white/[0.1] bg-[#111118] p-7 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.95),0_0_55px_-20px_rgba(124,58,237,0.45)] sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close verification modal"
          className="absolute right-4 top-4 grid size-9 place-items-center rounded-full border border-white/[0.08] bg-white/[0.03] text-(--color-text-muted) transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-(--color-brand) disabled:opacity-50"
        >
          <X className="size-4" aria-hidden="true" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="mb-4 grid size-12 place-items-center rounded-2xl border border-(--color-brand)/35 bg-(--color-brand)/15 text-violet-300">
            <ShieldCheck className="size-6" aria-hidden="true" />
          </div>

          <h2 id="otp-modal-title" className="text-2xl font-bold tracking-tight text-white">
            {title}
          </h2>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-(--color-text-muted)">
            We sent a 6-digit verification code to{" "}
            <span className="font-medium text-white">{email}</span>. Check your inbox and spam
            folder.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <OtpBoxes
            digits={digits}
            onChangeDigits={(next) => {
              setDigits(next);
              if (errorMessage) setErrorMessage("");
            }}
            disabled={submitting}
            hasError={Boolean(errorMessage)}
            autoFocusFirst
          />

          {extraFields}

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-center text-xs text-red-300"
            >
              {errorMessage}
            </p>
          )}

          {resendFeedback && (
            <p
              role="status"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-300"
            >
              <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{resendFeedback}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-(--color-brand) px-6 text-sm font-semibold text-white shadow-[0_12px_30px_-10px_rgba(124,58,237,0.8)] transition hover:bg-(--color-brand-hover) active:bg-(--color-brand-active) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-brand) disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            <span>{submitting ? submittingLabel : ctaLabel}</span>
          </button>
        </form>

        {onResend && (
          <div className="mt-5 text-center text-xs text-(--color-text-muted)">
            <span>Didn&apos;t receive the email? </span>
            {cooldown > 0 ? (
              <span className="font-medium text-violet-300/80">Resend in {cooldown}s</span>
            ) : (
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="font-semibold text-violet-300 transition hover:text-violet-200 hover:underline disabled:opacity-50"
              >
                {resending ? "Sending..." : "Resend code"}
              </button>
            )}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

export default function OtpVerificationModal({
  open,
  email,
  title = "Verification Code",
  ctaLabel = "Verify Account",
  submittingLabel = "Verifying...",
  onVerify,
  onResend,
  onClose,
  initialCooldownSeconds = 30,
  extraFields = null,
}) {
  return (
    <AnimatePresence>
      {open && (
        <OtpModalContent
          key={email || "otp-modal"}
          email={email}
          title={title}
          ctaLabel={ctaLabel}
          submittingLabel={submittingLabel}
          onVerify={onVerify}
          onResend={onResend}
          onClose={onClose}
          initialCooldownSeconds={initialCooldownSeconds}
          extraFields={extraFields}
        />
      )}
    </AnimatePresence>
  );
}
