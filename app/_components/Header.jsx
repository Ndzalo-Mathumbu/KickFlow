"use client";
import { usePathname } from "next/navigation";
import Navigation from "./Navigation";
import Image from "next/image";
import Link from "next/link";
import { KickflowDarkModeLogo } from "../_lib/helper";

const Header = function ({
  className = "",
  mobileFilterOpen = false,
  onToggleMobileFilters,
  topLineRef,
  middleLineRef,
  bottomLineRef,
  mobileFilterButtonRef,
}) {
  const pathName = usePathname();
  const alignDesktopNavigation = pathName !== "/" && pathName !== "/shop";
  const isProductDetail = pathName.startsWith("/shop/");
  const isAuthRoute =
    pathName === "/sign-in" ||
    pathName.startsWith("/sign-in/") ||
    pathName === "/sign-up" ||
    pathName.startsWith("/sign-up/") ||
    pathName === "/forgot-password" ||
    pathName.startsWith("/forgot-password/") ||
    pathName === "/reset-password" ||
    pathName.startsWith("/reset-password/");

  if (pathName === "/shop") {
    return (
      <header
        className={`relative z-50 flex h-16 w-full min-w-0 shrink-0 items-center justify-between px-4 lg:h-20 lg:px-5 ${className}`}
      >
        {/* Keep backdrop-filter on a background layer so fixed children inside Navigation still anchor to the viewport. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-(--color-background) shadow-[0_24px_32px_-8px_rgba(0,0,0,0.95)] backdrop-blur-xl after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-8 after:bg-gradient-to-b after:from-(--color-background)/90 after:via-(--color-background)/45 after:to-transparent after:content-[''] lg:hidden"
        />

        {/* Keep KickFlow clean and prominent at top-left on < lg without clipping */}
        <Link
          href="/"
          aria-label="KickFlow home"
          className="relative z-40 flex h-12 shrink-0 items-center lg:hidden"
        >
          <Image
            src={KickflowDarkModeLogo}
            alt="KickFlow"
            width={600}
            height={240}
            unoptimized
            priority
            className="h-14 w-auto max-w-[46vw] object-contain sm:h-16 sm:max-w-none"
          />
        </Link>

        <Navigation mobileShop />

        {/* Right-side filter drawer hamburger on < lg with matching translucent glass */}
        <button
          ref={mobileFilterButtonRef}
          type="button"
          onClick={onToggleMobileFilters}
          aria-label={mobileFilterOpen ? "Close filters" : "Open filters"}
          aria-expanded={mobileFilterOpen}
          aria-controls="mobile-shop-filter-drawer"
          className="relative z-[60] grid size-11 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-[#131318]/80 text-(--color-text-primary) shadow-[0_18px_55px_-24px_var(--color-background)] backdrop-blur-xl transition hover:bg-(--color-surface-hover) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand) lg:hidden"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 overflow-visible">
            <line
              data-hamburger-line="topLine"
              ref={topLineRef}
              x1="5"
              y1="6"
              x2="19"
              y2="6"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              className={`origin-center [transform-box:fill-box] transition-transform duration-200 ease-out motion-reduce:transition-none ${mobileFilterOpen ? "translate-y-[6px] rotate-45" : ""}`}
            />
            <line
              data-hamburger-line="middleLine"
              ref={middleLineRef}
              x1="5"
              y1="12"
              x2="19"
              y2="12"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              className={`origin-center [transform-box:fill-box] transition-[transform,opacity] duration-150 ease-out motion-reduce:transition-none ${mobileFilterOpen ? "scale-x-0 opacity-0" : "scale-x-100 opacity-100"}`}
            />
            <line
              data-hamburger-line="bottomLine"
              ref={bottomLineRef}
              x1="5"
              y1="18"
              x2="19"
              y2="18"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              className={`origin-center [transform-box:fill-box] transition-transform duration-200 ease-out motion-reduce:transition-none ${mobileFilterOpen ? "-translate-y-[6px] -rotate-45" : ""}`}
            />
          </svg>
        </button>
      </header>
    );
  }

  if (pathName === "/") {
    return (
      <header
        className={`pointer-events-none fixed inset-x-0 top-3 z-50 flex h-12 w-full items-center justify-between px-3 sm:top-4 sm:h-20 sm:px-8 lg:px-10 ${className}`}
      >
        <Link href="/" aria-label="KickFlow home" className="pointer-events-auto relative z-50 shrink-0">
          <Image src={KickflowDarkModeLogo} alt="KickFlow" width={600} height={240} unoptimized priority className="h-12 w-auto max-w-[30vw] object-contain sm:h-20 sm:max-w-none lg:h-28" />
        </Link>
        <Navigation mobileShop headerRow={alignDesktopNavigation} productDetail={isProductDetail} />
      </header>
    );
  }

  return (
    <header
      className={`${isProductDetail ? "absolute inset-x-0 top-0" : "relative"} ${isAuthRoute ? "hidden lg:flex" : "flex"} z-50 h-20 w-full items-center justify-between px-4 sm:h-[5.5rem] md:px-6 ${className}`}
    >
      {/* Solid #000000 header backing with smooth downward black vignette fade-out over scrolling content */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#000000] shadow-[0_20px_32px_-10px_rgba(0,0,0,0.95)]"
      />
      <div
        aria-hidden="true"
        style={{
          background:
            "linear-gradient(to bottom, #000000 0%, rgba(0, 0, 0, 0.8) 40%, transparent 100%)",
        }}
        className="pointer-events-none absolute inset-x-0 top-full h-12 sm:h-14"
      />

      <Link
        href="/"
        aria-label="KickFlow home"
        className="relative z-20 flex h-full shrink-0 items-center py-2"
      >
        <Image
          src={KickflowDarkModeLogo}
          alt="KickFlow"
          width={600}
          height={240}
          unoptimized
          priority
          className="h-[4.5rem] w-auto max-w-[52vw] object-contain sm:h-24 sm:max-w-none lg:h-28"
        />
      </Link>

      <Navigation mobileShop headerRow={alignDesktopNavigation} productDetail={isProductDetail} />
    </header>
  );
};
export default Header;
