"use client";
import { usePathname } from "next/navigation";
import Logo from "./Logo";
import Navigation from "./Navigation";
import Searchbar from "./Searchbar";
import Image from "next/image";
import Link from "next/link";
import { KickflowDarkModeIcon, KickflowDarkModeLogo } from "../_lib/helper";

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

  if (pathName === "/shop") {
    return (
      <header className={`relative flex h-16 w-full min-w-0 shrink-0 items-center justify-between px-2 md:h-20 md:px-5 ${className}`}>
        <Link href="/" aria-label="KickFlow home" className="relative z-40 grid size-11 shrink-0 place-items-center md:hidden">
          <Image
            src={KickflowDarkModeIcon}
            alt="KickFlow"
            width={48}
            height={48}
            unoptimized
            priority
            className="size-12 object-contain"
          />
        </Link>

        <Navigation mobileShop />

        <button
          ref={mobileFilterButtonRef}
          type="button"
          onClick={onToggleMobileFilters}
          aria-label={mobileFilterOpen ? "Close filters" : "Open filters"}
          aria-expanded={mobileFilterOpen}
          aria-controls="mobile-shop-filter-drawer"
          className="relative z-[60] grid size-11 shrink-0 place-items-center rounded-full border border-(--color-border)/70 bg-(--color-surface-secondary)/75 text-(--color-text-primary) shadow-[0_12px_34px_-18px_var(--color-background)] backdrop-blur-md transition hover:bg-(--color-surface-hover) focus-visible:outline focus-visible:outline-2 focus-visible:outline-(--color-brand) md:hidden"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 overflow-visible">
            <line data-hamburger-line="topLine" ref={topLineRef} x1="5" y1="6" x2="19" y2="6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <line data-hamburger-line="middleLine" ref={middleLineRef} x1="5" y1="12" x2="19" y2="12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <line data-hamburger-line="bottomLine" ref={bottomLineRef} x1="5" y1="18" x2="19" y2="18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </header>
    );
  }

  return (
    <header
      className={`${pathName === "/" ? "pointer-events-none fixed inset-x-0 top-3 z-50 flex h-12 w-full items-center justify-between px-3 sm:top-4 sm:h-20 sm:px-8 lg:px-10" : "flex h-20 items-center justify-between md:px-5"} ${className}`}
    >
      {pathName === "/" && <Link href="/" aria-label="KickFlow home" className="pointer-events-auto relative z-50 shrink-0"><Image src={KickflowDarkModeLogo} alt="KickFlow" width={600} height={240} unoptimized priority className="h-12 w-auto max-w-[30vw] object-contain sm:h-20 sm:max-w-none lg:h-28" /></Link>}
      {pathName !== "/" && <Logo />}
      {pathName !== "/" && (
        <>
          <div className="mx-3 flex-1 md:hidden">
            <Searchbar
              useAutocomplete={true}
              searchIconHover="hover:scale-105 transition-transform duration-200"
              placeholder="Search..."
              className="w-full p-1 bg-(--color-input-background) border-(color-input-border) border text-(--color-input-text) placeholder:text-(--color-input-placeholder) focus:ring-0 focus:outline-none rounded-sm"
            />
          </div>
        </>
      )}
      <Navigation mobileShop={pathName === "/"} />
    </header>
  );
};
export default Header;
