"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import googleImage from "../../public/googleImage.png";
import { KickflowDarkModeLogo } from "../_lib/helper";

export function AuthGradientBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="auth-gradient-mesh absolute inset-0" />
      <div className="auth-mesh-orb-1 absolute -top-14 -left-10 h-64 w-64 rounded-full bg-white/35 blur-3xl" />
      <div className="auth-mesh-orb-2 absolute top-1/4 -right-12 h-72 w-72 rounded-full bg-[#a78bfa]/55 blur-3xl" />
      <div className="auth-mesh-orb-3 absolute -bottom-16 left-1/4 h-72 w-72 rounded-full bg-[#312e81]/75 blur-3xl" />
      <div
        className="absolute inset-0 opacity-20 mix-blend-soft-light"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.5) 0.75px, transparent 0.75px)",
          backgroundSize: "14px 14px",
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#06030d]/85 via-transparent to-[#06030d]/20" />
    </div>
  );
}

function GoogleAuthPill({ href, label = "Continue with Google", pillRounded = true }) {
  return (
    <a
      href={href}
      aria-label={label}
      className={`group flex w-full items-center justify-center gap-3 border border-white/[0.12] bg-[#181822] px-5 py-3 text-sm font-medium text-white transition hover:border-(--color-brand-hover) hover:bg-[#1f1f2c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-brand) ${
        pillRounded ? "rounded-full" : "rounded-xl"
      }`}
    >
      <Image
        src={googleImage}
        alt=""
        width={20}
        height={20}
        quality={100}
        className="size-5 shrink-0 rounded-full"
      />
      <span>{label}</span>
    </a>
  );
}

export default function AuthShell({
  title,
  subtitle,
  panelKicker = "KickFlow Marketplace",
  panelHeadline = "Your direct pass to verified heat & independent drops.",
  panelSubtext = "Discover, buy, and sell authentic sneakers from trusted independent sellers across South Africa and beyond.",
  showGoogle = false,
  googleHref = "/api/cognito/login?provider=Google",
  googleLabel = "Continue with Google",
  mobileBackHref = "/",
  footer = null,
  children,
}) {
  return (
    <div className="flex min-h-full w-full items-center justify-center py-2 sm:py-6">
      {/* Desktop Split-Card Layout (lg and up) */}
      <div className="hidden w-full max-w-[980px] grid-cols-12 overflow-hidden rounded-[28px] border border-white/[0.09] bg-[#0d0d13] p-3.5 shadow-[0_32px_95px_-30px_rgba(124,58,237,0.42)] lg:grid">
        {/* Left Animated Gradient Panel */}
        <section className="relative col-span-5 flex min-h-[580px] flex-col justify-between overflow-hidden rounded-[22px] p-8">
          <AuthGradientBackdrop />

          {/* Enlarged KickFlow Logo on Top-Left of Animated Gradient Panel */}
          <div className="relative z-10 flex items-start justify-start">
            <Link
              href="/"
              aria-label="Back to KickFlow home"
              className="-ml-1 -mt-1 inline-flex items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Image
                src={KickflowDarkModeLogo}
                alt="KickFlow"
                width={380}
                height={152}
                unoptimized
                priority
                className="h-20 w-auto object-contain drop-shadow-[0_10px_28px_rgba(0,0,0,0.55)] xl:h-24"
              />
            </Link>
          </div>

          {/* Bottom-left Editorial Copy */}
          <div className="relative z-10 mt-auto space-y-3 pt-12">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-100/95">
              {panelKicker}
            </p>
            <h2 className="text-[28px] font-bold leading-[1.18] tracking-tight text-white">
              {panelHeadline}
            </h2>
            <p className="max-w-xs text-sm leading-relaxed text-violet-100/85">
              {panelSubtext}
            </p>
          </div>
        </section>

        {/* Right Form Panel */}
        <section className="relative col-span-7 flex flex-col justify-center px-10 py-10 xl:px-14">
          <div className="mx-auto w-full max-w-[400px]">
            <h1 className="text-3xl font-bold tracking-tight text-white">{title}</h1>
            {subtitle && (
              <p className="mt-2 text-sm leading-relaxed text-(--color-text-muted)">
                {subtitle}
              </p>
            )}

            <div className="mt-7">{children}</div>

            {showGoogle && (
              <div className="mt-6">
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-white/[0.1]" />
                  <span className="text-xs font-medium text-(--color-text-muted)">
                    or continue with
                  </span>
                  <div className="h-px flex-1 bg-white/[0.1]" />
                </div>
                <div className="mt-4">
                  <GoogleAuthPill href={googleHref} label={googleLabel} pillRounded />
                </div>
              </div>
            )}

            {footer && (
              <div className="mt-6 text-center text-sm text-(--color-text-muted)">
                {footer}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Mobile & Tablet Overlapping Sheet Layout (below lg) */}
      <div className="w-full max-w-[440px] overflow-hidden rounded-[28px] border border-white/[0.09] bg-[#0d0d13] shadow-[0_24px_75px_-24px_rgba(124,58,237,0.42)] lg:hidden">
        {/* Top Animated Gradient Header */}
        <div className="relative px-6 pt-5 pb-12">
          <AuthGradientBackdrop />

          <div className="relative z-10 flex items-center justify-between">
            <Link
              href={mobileBackHref}
              aria-label="Go back"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/25 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md transition hover:bg-black/40"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Back</span>
            </Link>

            <Link href="/" aria-label="KickFlow home" className="inline-flex items-center">
              <Image
                src={KickflowDarkModeLogo}
                alt="KickFlow"
                width={280}
                height={112}
                unoptimized
                priority
                className="h-12 w-auto object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)] sm:h-14"
              />
            </Link>
          </div>

          <div className="relative z-10 mt-5 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-violet-100/85 sm:text-sm">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Overlapping Rounded Form Sheet */}
        <div className="relative z-10 -mt-6 rounded-t-[28px] border-t border-white/[0.08] bg-[#0d0d13] px-6 pt-7 pb-8">
          {showGoogle && (
            <div className="mb-5">
              <GoogleAuthPill href={googleHref} label={googleLabel} pillRounded />
              <div className="mt-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-white/[0.1]" />
                <span className="text-xs font-medium text-(--color-text-muted)">or</span>
                <div className="h-px flex-1 bg-white/[0.1]" />
              </div>
            </div>
          )}

          {children}

          {footer && (
            <div className="mt-6 text-center text-sm text-(--color-text-muted)">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
