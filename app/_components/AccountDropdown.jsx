"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import {
  Heart,
  LogIn,
  MapPinHouse,
  PackageCheckIcon,
  SettingsIcon,
  UserRound,
  UserIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/app/_components/UI/dropdown-menu";

function getInitials(user) {
  const source = user?.name?.trim() || user?.email?.trim() || "";
  const parts = source.includes("@") ? source.split("@")[0].split(/[._\s-]+/) : source.split(/\s+/);
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
}

export function AccountDropDownMenu({
  user,
  desktopMode = false,
  compactMode = false,
  expanded = false,
  labelExpanded = expanded,
  onExpandedChange,
  labelKey,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
}) {
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null);
  const popupRef = useRef(null);
  const menuActionsRef = useRef(null);
  const animationContextRef = useRef(null);
  const animationRef = useRef(null);
  const updateOpen = (nextOpen, eventDetails) => {
    // Let GSAP finish closing before Base UI unmounts the popup.
    if (!nextOpen) eventDetails?.preventUnmountOnClose();
    onExpandedChange?.(nextOpen);
  };

  useEffect(() => {
    const context = gsap.context(() => {});
    animationContextRef.current = context;
    return () => {
      animationRef.current?.kill();
      context.revert();
      animationContextRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const popup = popupRef.current;
    if (!popup || !animationContextRef.current) return;

    animationContextRef.current.add(() => {
      animationRef.current?.kill();
      gsap.killTweensOf(popup);
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (expanded) {
        gsap.set(popup, { pointerEvents: "auto" });
        if (reduceMotion) {
          gsap.set(popup, { autoAlpha: 1, y: 0, scale: 1 });
          return;
        }

        animationRef.current = gsap.fromTo(
          popup,
          { autoAlpha: 0, y: -6, scale: 0.96, transformOrigin: "top right" },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.24, ease: "power2.out", overwrite: "auto" },
        );
        return;
      }

      gsap.set(popup, { pointerEvents: "none" });
      // The menu stays mounted but inert until this callback runs.
      const finishClose = () => menuActionsRef.current?.unmount();
      if (reduceMotion) {
        gsap.set(popup, { autoAlpha: 0, y: -6, scale: 0.96 });
        finishClose();
        return;
      }

      animationRef.current = gsap.to(popup, {
        autoAlpha: 0,
        y: -6,
        scale: 0.96,
        duration: 0.2,
        ease: "power2.in",
        overwrite: "auto",
        onComplete: finishClose,
      });
    });
  }, [expanded]);

  return (
    <DropdownMenu
      open={desktopMode ? expanded : undefined}
      onOpenChange={desktopMode ? updateOpen : undefined}
      actionsRef={desktopMode ? menuActionsRef : undefined}
    >
      <DropdownMenuTrigger
        openOnHover={!desktopMode}
        closeDelay={200}
        aria-label={user?.email ? `Account for ${user.email}` : "Account"}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        onFocus={onFocus}
        onBlur={onBlur}
        className={`flex shrink-0 items-center gap-2 rounded-full transition-colors ${
          desktopMode
            ? compactMode
              ? `size-8 min-h-0 justify-center px-0 ${expanded ? "bg-(--color-brand-subtle) text-(--color-brand-hover)" : "text-(--color-text-secondary) hover:bg-(--color-surface-hover) hover:text-(--color-text-primary)"}`
              : `min-h-11 max-w-[230px] px-2.5 ${expanded ? "bg-violet-100 text-neutral-950" : "text-white hover:bg-white/10"}`
            : "text-left text-sm text-(--color-text-primary)"
        }`}
      >
        <span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border border-(--color-border) bg-(--color-brand) text-[11px] font-semibold text-white ${compactMode ? "size-7" : "size-8"}`}>
          {user?.avatar && failedAvatarUrl !== user.avatar ? (
            <Image
              src={user.avatar}
              alt=""
              width={32}
              height={32}
              unoptimized
              onError={() => setFailedAvatarUrl(user.avatar)}
              className="size-full object-cover"
            />
          ) : user ? getInitials(user) || <UserRound aria-hidden="true" className="size-5" /> : <UserRound aria-hidden="true" className="size-5" />}
        </span>
        <span
          data-nav-label={labelKey}
          className={desktopMode ? compactMode ? "sr-only" : "nav-roll-label" : "flex min-w-0 flex-col leading-tight"}
          aria-hidden={desktopMode && !labelExpanded}
        >
          <span className="font-medium">Account</span>
          <span className={`text-xs ${desktopMode ? "text-neutral-600" : "text-(--color-text-muted)"}`}>
            {user?.email || "Sign in to KickFlow"}
          </span>
        </span>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        ref={popupRef}
        align="end"
        sideOffset={desktopMode ? 8 : 4}
        inert={desktopMode ? !expanded : undefined}
        style={desktopMode ? { animation: "none" } : undefined}
        className={`min-w-48 rounded-xl border border-white/10 bg-neutral-950 text-white shadow-2xl ${desktopMode ? "right-0" : ""}`}
      >
        <DropdownMenuItem className="rounded-lg py-2.5 hover:bg-white/10">
          <UserIcon className="text-violet-300" />
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-lg py-2.5 hover:bg-white/10">
          <PackageCheckIcon className="text-violet-300" />
          Orders
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-lg py-2.5 hover:bg-white/10">
          <Heart className="text-violet-300" />
          Wishlist
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-lg py-2.5 hover:bg-white/10">
          <MapPinHouse className="text-violet-300" />
          Addresses
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-lg py-2.5 hover:bg-white/10">
          <SettingsIcon className="text-violet-300" />
          Settings
        </DropdownMenuItem>
        <DropdownMenuSeparator className="my-1 bg-white/10" />
        <DropdownMenuItem className="rounded-lg py-2.5 hover:bg-white/10">
          <LogIn className="size-4 text-violet-300" />
          <Link href="/sign-up">Sign Up</Link>
        </DropdownMenuItem>
        {!user && (
          <>
            <DropdownMenuItem className="rounded-lg py-2.5 hover:bg-white/10">
              <LogIn className="size-4 text-violet-300" />
              <Link href="/sign-in">Sign in</Link>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
