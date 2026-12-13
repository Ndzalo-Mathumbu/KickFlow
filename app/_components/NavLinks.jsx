"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import gsap from "gsap";
import {
  Flame,
  LayoutGrid,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  X,
  SlidersHorizontal,
} from "lucide-react";
import { countActiveShopFilters } from "../_lib/helper";
import { getNavigationData } from "@/app/_lib/actions";
import { AccountDropDownMenu } from "./AccountDropdown";

const desktopItems = [
  { key: "trending", label: "Trending", href: "/trending", Icon: Flame },
  { key: "shop", label: "Shop", href: "/shop", Icon: Store },
  { key: "new-arrivals", label: "New Arrivals", href: "/new-arrivals", Icon: Sparkles },
  { key: "collections", label: "Collections", href: "/collections", Icon: LayoutGrid },
];

const otherDesktopItems = [
  { key: "search", label: "Search", Icon: Search },
  { key: "cart", label: "Cart", href: "/cart", Icon: ShoppingBag },
];

function isEditableTarget(target) {
  return target instanceof HTMLElement && (
    target.isContentEditable ||
    target.matches("input, textarea, select, [role='textbox'], [role='combobox']")
  );
}

const subscribeDesktopViewport = (onStoreChange) => {
  const mql = window.matchMedia("(min-width: 1024px)");
  mql.addEventListener("change", onStoreChange);
  return () => mql.removeEventListener("change", onStoreChange);
};
const getDesktopViewportSnapshot = () => window.matchMedia("(min-width: 1024px)").matches;
const getDesktopViewportServerSnapshot = () => true;
const subscribeNoop = () => () => {};
const getClientTrue = () => true;
const getClientFalse = () => false;

const NavLinks = function ({ mobileShop = false, headerRow = false, productDetail = false }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeShopFilterCount = countActiveShopFilters(searchParams);
  const router = useRouter();
  const rootRef = useRef(null);
  const searchPanelRef = useRef(null);
  const searchInputRef = useRef(null);
  const searchButtonRef = useRef(null);
  const mobileSearchButtonRef = useRef(null);
  const searchSurfaceRef = useRef(null);
  const mobileNavRef = useRef(null);
  const mobileDockControlsRef = useRef(null);
  const mobileSearchPanelRef = useRef(null);
  const mobileSearchInputRef = useRef(null);
  const mobileSearchSurfaceRef = useRef(null);
  const animationContext = useRef(null);
  const searchTimelineRef = useRef(null);
  const hoverClearTimerRef = useRef(null);
  const previousVisibleLabelsRef = useRef(new Set());
  const [hoveredKey, setHoveredKey] = useState(null);
  const [focusedKey, setFocusedKey] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [cartCount, setCartCount] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const isDesktopViewport = useSyncExternalStore(
    subscribeDesktopViewport,
    getDesktopViewportSnapshot,
    getDesktopViewportServerSnapshot,
  );
  const isClient = useSyncExternalStore(subscribeNoop, getClientTrue, getClientFalse);

  const activeRouteKey = desktopItems.find((item) =>
    pathname === item.href || pathname.startsWith(`${item.href}/`),
  )?.key ?? (pathname === "/cart" || pathname.startsWith("/cart/") ? "cart" : null);
  const isCollectionsRoute =
    pathname === "/collections" || pathname.startsWith("/collections/");
  const isTrendingRoute =
    pathname === "/trending" || pathname.startsWith("/trending/");
  const isCartRoute =
    pathname === "/cart" || pathname.startsWith("/cart/");
  const isShopRoute =
    pathname === "/shop" || pathname.startsWith("/shop/");
  const isAuthRoute =
    pathname === "/sign-in" ||
    pathname.startsWith("/sign-in/") ||
    pathname === "/sign-up" ||
    pathname.startsWith("/sign-up/") ||
    pathname === "/forgot-password" ||
    pathname.startsWith("/forgot-password/") ||
    pathname === "/reset-password" ||
    pathname.startsWith("/reset-password/");
  const searchSupported =
    !isCollectionsRoute && !isTrendingRoute && !isCartRoute && !isShopRoute && !isAuthRoute;

  // The pathname stays authoritative for active state; hover and focus reveal labels only.
  const isLabelVisible = useCallback((key) => {
    if (key === "search") return searchOpen || hoveredKey === key || focusedKey === key;
    if (key === "account") return accountOpen || hoveredKey === key || focusedKey === key;
    return activeRouteKey === key || hoveredKey === key || focusedKey === key;
  }, [activeRouteKey, accountOpen, focusedKey, hoveredKey, searchOpen]);

  const revealLabelForKeyboardFocus = (key, event) => {
    if (event.currentTarget.matches(":focus-visible")) setFocusedKey(key);
  };

  const handleLabelPointerEnter = (key, event) => {
    if (event.pointerType === "touch") return;
    clearTimeout(hoverClearTimerRef.current);
    setHoveredKey(key);
  };

  const handleLabelPointerLeave = (key, event) => {
    if (event.pointerType === "touch") return;
    clearTimeout(hoverClearTimerRef.current);
    hoverClearTimerRef.current = setTimeout(() => {
      setHoveredKey((current) => current === key ? null : current);
    }, 80);
  };

  useEffect(() => () => clearTimeout(hoverClearTimerRef.current), []);

  useEffect(() => {
    const dock = mobileDockControlsRef.current;
    if (!dock || pathname === "/" || isDesktopViewport) return undefined;

    const scrollContainer = document.querySelector("main");
    let lastY = scrollContainer?.scrollTop ?? window.scrollY;
    let dockHidden = false;
    let animation;
    const setDockVisible = (visible) => {
      if (dockHidden === !visible) return;
      dockHidden = !visible;
      animation?.kill();
      if (!visible) {
        setAccountOpen(false);
        dock.style.pointerEvents = "none";
      } else {
        dock.style.pointerEvents = "auto";
      }
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      animation = gsap.to(dock, {
        y: visible ? 0 : 110,
        autoAlpha: visible ? 1 : 0,
        duration: reducedMotion ? 0 : 0.24,
        ease: "power2.out",
        overwrite: "auto",
      });
    };
    gsap.set(dock, { y: 0, autoAlpha: 1, pointerEvents: "auto" });

    const onScroll = (event) => {
      const target = event.currentTarget;
      const currentY = target === window ? window.scrollY : target.scrollTop;
      const delta = currentY - lastY;
      const popupOpen = accountOpen ||
        document.documentElement.dataset.edgePanelOpen === "true" ||
        document.documentElement.dataset.shopDrawerOpen === "true";
      if (popupOpen || currentY <= 12) {
        setDockVisible(true);
      } else if (delta > 6 && currentY > 40) {
        setDockVisible(false);
      } else if (delta < -6) {
        setDockVisible(true);
      }
      lastY = currentY;
    };

    const source = scrollContainer ?? window;
    source.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      source.removeEventListener("scroll", onScroll);
      animation?.kill();
      gsap.set(dock, { clearProps: "transform,opacity,visibility,pointerEvents" });
    };
  }, [pathname, isDesktopViewport, accountOpen]);

  const refreshNavigationData = useCallback(async () => {
    try {
      // This server action reads the authenticated profile and sums CartItems.quantity.
      const data = await getNavigationData();
      setProfile(data.user);
      setCartCount(data.cartCount);
    } catch (error) {
      console.error("Unable to load navbar account and cart data", error);
    }
  }, []);

  useEffect(() => {
    const refreshFrame = requestAnimationFrame(refreshNavigationData);
    return () => cancelAnimationFrame(refreshFrame);
  }, [pathname, refreshNavigationData]);

  useEffect(() => {
    const handleCartUpdate = () => refreshNavigationData();
    window.addEventListener("kickflow:cart-updated", handleCartUpdate);
    return () => window.removeEventListener("kickflow:cart-updated", handleCartUpdate);
  }, [refreshNavigationData]);

  useEffect(() => {
    const context = gsap.context(() => {}, rootRef);
    animationContext.current = context;
    return () => {
      context.revert();
      previousVisibleLabelsRef.current = new Set();
      animationContext.current = null;
    };
  }, []);

  useEffect(() => {
    const context = animationContext.current;
    if (!context) return;

    context.add(() => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const labelKeys = [...desktopItems.map((item) => item.key), ...otherDesktopItems.map((item) => item.key), "account"];
      const previousVisible = previousVisibleLabelsRef.current;
      const nextVisible = new Set(labelKeys.filter(isLabelVisible));

      labelKeys.forEach((key) => {
        if (previousVisible.has(key) === nextVisible.has(key)) return;
        const label = rootRef.current?.querySelector(`[data-nav-label="${key}"]`);
        if (!label) return;

        const shouldExpand = nextVisible.has(key);
        const targetWidth = shouldExpand ? label.scrollWidth : 0;
        gsap.killTweensOf(label);

        if (reduceMotion) {
          gsap.set(label, {
            width: targetWidth,
            opacity: shouldExpand ? 1 : 0,
            x: shouldExpand ? 0 : -6,
          });
          return;
        }

        gsap.to(label, {
          width: targetWidth,
          opacity: shouldExpand ? 1 : 0,
          x: shouldExpand ? 0 : -6,
          duration: shouldExpand ? 0.2 : 0.14,
          ease: shouldExpand ? "power2.out" : "power2.in",
          overwrite: "auto",
        });
      });
      previousVisibleLabelsRef.current = nextVisible;
    });
  }, [activeRouteKey, hoveredKey, focusedKey, searchOpen, accountOpen, isLabelVisible]);

  useEffect(() => {
    const activePanel = isDesktopViewport ? searchPanelRef.current : mobileSearchPanelRef.current;
    const activeSurface = isDesktopViewport ? searchSurfaceRef.current : mobileSearchSurfaceRef.current;
    const inactivePanel = isDesktopViewport ? mobileSearchPanelRef.current : searchPanelRef.current;
    if (inactivePanel) {
      gsap.set(inactivePanel, { visibility: "hidden", opacity: 0, pointerEvents: "none" });
    }
    if (!activePanel || !activeSurface) return undefined;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    searchTimelineRef.current?.kill();
    gsap.killTweensOf(activeSurface);

    if (reduceMotion) {
      gsap.set(activePanel, {
        visibility: searchOpen ? "visible" : "hidden",
        opacity: searchOpen ? 1 : 0,
        pointerEvents: searchOpen ? "auto" : "none",
      });
      gsap.set(activeSurface, {
        y: 0,
        scaleX: 1,
        visibility: searchOpen ? "visible" : "hidden",
        opacity: searchOpen ? 1 : 0,
      });
      return undefined;
    }

    if (searchOpen) {
      gsap.set(activePanel, { visibility: "visible", opacity: 1, pointerEvents: "auto" });
      // Animate the input surface, not its transparent positioning wrapper.
      searchTimelineRef.current = gsap.timeline({ defaults: { overwrite: "auto" } })
        .fromTo(
          activeSurface,
          { y: -18, scaleX: 0.94, opacity: 0, visibility: "visible", transformOrigin: "center top" },
          { y: 0, scaleX: 0.94, opacity: 1, visibility: "visible", duration: 0.16, ease: "power2.out" },
        )
        .to(activeSurface, { scaleX: 1, duration: 0.18, ease: "power2.out" });
    } else {
      gsap.set(activePanel, { pointerEvents: "none" });
      searchTimelineRef.current = gsap.timeline({
        defaults: { overwrite: "auto" },
        onComplete: () => gsap.set(activePanel, { visibility: "hidden", opacity: 0 }),
      }).to(activeSurface, { y: -18, scaleX: 0.94, opacity: 0, duration: 0.16, ease: "power2.in" });
    }

    return () => {
      searchTimelineRef.current?.kill();
    };
  }, [searchOpen, isDesktopViewport, isClient]);

  useEffect(() => {
    if (!searchOpen) return undefined;
    const focusFrame = requestAnimationFrame(() => {
      const isSmallScreen = window.matchMedia("(max-width: 1023px)").matches;
      (isSmallScreen ? mobileSearchInputRef.current : searchInputRef.current)?.focus();
    });
    return () => cancelAnimationFrame(focusFrame);
  }, [searchOpen]);

  useEffect(() => {
    const query = searchText.trim();
    if (!searchOpen || query.length < 2) return undefined;

    const controller = new AbortController();
    const debounce = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const response = await fetch(
          `/api/searchedSneakers?user-search=${encodeURIComponent(query)}`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error("Search request failed");
        setSearchResults(await response.json());
      } catch (error) {
        if (error.name !== "AbortError") setSearchResults([]);
      } finally {
        if (!controller.signal.aborted) setSearchLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(debounce);
      controller.abort();
    };
  }, [searchOpen, searchText]);

  const closeSearch = useCallback((restoreFocus = false) => {
    setSearchOpen(false);
    setSearchResults([]);
    setSearchLoading(false);
    if (restoreFocus) requestAnimationFrame(() => {
      const isSmallScreen = window.matchMedia("(max-width: 1023px)").matches;
      (isSmallScreen ? mobileSearchButtonRef.current : searchButtonRef.current)?.focus();
    });
  }, []);

  const openSearch = useCallback(() => {
    setAccountOpen(false);
    window.dispatchEvent(new Event("kickflow:close-edge-panel"));
    setSearchOpen(true);
  }, []);

  useEffect(() => {
    const handleKeyboard = (event) => {
      if (event.key === "Escape" && searchOpen) {
        event.preventDefault();
        closeSearch(true);
        return;
      }

      if (searchSupported && event.key === "/" && !searchOpen && !isEditableTarget(event.target)) {
        event.preventDefault();
        openSearch();
      }
    };

    document.addEventListener("keydown", handleKeyboard);
    return () => document.removeEventListener("keydown", handleKeyboard);
  }, [searchOpen, closeSearch, openSearch, searchSupported]);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      const insideDesktopNav = rootRef.current?.contains(event.target);
      const insideMobileNav = mobileNavRef.current?.contains(event.target);
      if (searchOpen && !insideDesktopNav && !insideMobileNav) {
        closeSearch();
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [searchOpen, closeSearch]);

  const selectSearchResult = (queryValue = searchText) => {
    const query = queryValue.trim();
    if (!query) return;
    closeSearch();
    setSearchText(query);
    router.push(`/shop?search=${encodeURIComponent(query)}`);
  };

  const handleAccountOpenChange = (open) => {
    setSearchOpen(false);
    setSearchResults([]);
    setSearchLoading(false);
    if (open) window.dispatchEvent(new Event("kickflow:close-edge-panel"));
    setAccountOpen(open);
  };

  const mobileDockContent = mobileShop && !isAuthRoute ? (
    <div
      ref={mobileNavRef}
      className={
        pathname === "/"
          ? "pointer-events-none fixed inset-x-0 top-3 bottom-auto z-50 flex justify-end bg-transparent px-3 lg:hidden"
          : "pointer-events-none fixed inset-x-0 bottom-4 z-50 flex items-center justify-center gap-3 bg-transparent px-2 lg:hidden"
      }
    >
      <div ref={mobileDockControlsRef} className="flex items-center gap-3">
      <nav
        aria-label="Shop navigation"
        className={`pointer-events-auto flex flex-nowrap items-center gap-0.5 whitespace-nowrap rounded-full border ${productDetail ? "border-white/10 bg-[#131318]/75" : "border-white/[0.08] bg-[#131318]/80"} p-1 text-(--color-text-primary) shadow-[0_18px_55px_-24px_var(--color-background)] backdrop-blur-xl min-[380px]:gap-1`}
      >
        {desktopItems.map(({ key, label, href, Icon }) => {
          const active = activeRouteKey === key;
          return (
            <Link
              key={key}
              href={href}
              transitionTypes={["slide-in"]}
              onClick={() => { closeSearch(); setAccountOpen(false); }}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              title={label}
              className={`grid size-7 shrink-0 place-items-center rounded-full transition-colors min-[380px]:size-8 ${active ? "bg-(--color-brand-subtle) text-(--color-brand-hover)" : "text-(--color-text-secondary) hover:bg-(--color-surface-hover) hover:text-(--color-text-primary)"}`}
            >
              <Icon aria-hidden="true" className="size-4" />
            </Link>
          );
        })}

        {searchSupported && <button
          ref={mobileSearchButtonRef}
          type="button"
          onClick={() => searchOpen ? closeSearch() : openSearch()}
          aria-label={searchOpen ? "Close search" : "Open search"}
          aria-expanded={searchOpen}
          title="Search"
          className={`grid size-7 shrink-0 place-items-center rounded-full transition-colors min-[380px]:size-8 ${searchOpen ? "bg-(--color-brand-subtle) text-(--color-brand-hover)" : "text-(--color-text-secondary) hover:bg-(--color-surface-hover) hover:text-(--color-text-primary)"}`}
        >
          {searchOpen ? <X aria-hidden="true" className="size-4" /> : <Search aria-hidden="true" className="size-4" />}
        </button>}

        <Link
          href="/cart"
          transitionTypes={["slide-in"]}
          onClick={() => { closeSearch(); setAccountOpen(false); }}
          aria-label={cartCount > 0 ? `Cart, ${cartCount} items` : "Cart"}
          aria-current={activeRouteKey === "cart" ? "page" : undefined}
          title="Cart"
          className={`relative grid size-7 shrink-0 place-items-center rounded-full transition-colors min-[380px]:size-8 ${activeRouteKey === "cart" ? "bg-(--color-brand-subtle) text-(--color-brand-hover)" : "text-(--color-text-secondary) hover:bg-(--color-surface-hover) hover:text-(--color-text-primary)"}`}
        >
          <ShoppingBag aria-hidden="true" className="size-4" />
          {cartCount > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-3.5 place-items-center rounded-full bg-(--color-brand) px-1 text-[8px] font-semibold leading-3 text-white">{cartCount > 99 ? "99+" : cartCount}</span>}
        </Link>

        <AccountDropDownMenu
          user={profile}
          desktopMode
          compactMode
          mobileAnchorBottom={pathname !== "/"}
          expanded={!isDesktopViewport && accountOpen}
          labelExpanded={false}
          onExpandedChange={handleAccountOpenChange}
        />
      </nav>

      {pathname === "/shop" && (
        <button
          type="button"
          onClick={() => {
            closeSearch();
            setAccountOpen(false);
            window.dispatchEvent(new Event("kickflow:toggle-edge-panel"));
          }}
          aria-label={`Filter and sort, ${activeShopFilterCount} active filters`}
          className="pointer-events-auto relative z-[60] grid size-10 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-[#131318]/80 text-(--color-text-primary) shadow-[0_18px_55px_-24px_var(--color-background)] backdrop-blur-xl transition hover:bg-(--color-surface-hover)"
        >
          <SlidersHorizontal className="size-4" />
          {activeShopFilterCount > 0 && (
            <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-(--color-brand) text-[10px] text-white">
              {activeShopFilterCount}
            </span>
          )}
        </button>
      )}
      </div>

      {searchSupported && (
        <div
          ref={mobileSearchPanelRef}
          aria-hidden={!searchOpen}
          inert={!searchOpen ? true : undefined}
          className={`fixed left-1/2 top-16 z-[110] w-[min(28rem,calc(100vw-1.5rem))] -translate-x-1/2 pt-2 sm:top-20 ${searchOpen ? "pointer-events-auto visible opacity-100" : "pointer-events-none invisible opacity-0"}`}
        >
          <form
            ref={mobileSearchSurfaceRef}
            role="search"
            onSubmit={(event) => { event.preventDefault(); selectSearchResult(searchText); }}
            className="flex min-h-12 items-center gap-3 rounded-full border border-white/[0.10] bg-[#131318]/85 px-4 text-white shadow-[0_18px_55px_-24px_var(--color-background)] backdrop-blur-xl focus-within:border-(--color-brand-hover)"
          >
            <Search aria-hidden="true" className="size-4 shrink-0 text-(--color-text-muted)" />
            <input
              ref={mobileSearchInputRef}
              type="search"
              value={searchText}
              onChange={(event) => {
                setSearchText(event.target.value);
                setSearchResults([]);
                setSearchLoading(false);
              }}
              placeholder="Search sneakers and brands"
              aria-label="Search sneakers"
              tabIndex={searchOpen ? 0 : -1}
              className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-(--color-text-muted)"
            />
            {searchText ? (
              <button type="button" onClick={() => { setSearchText(""); setSearchResults([]); mobileSearchInputRef.current?.focus(); }} aria-label="Clear search" className="grid size-8 shrink-0 place-items-center rounded-full text-(--color-text-muted) hover:bg-(--color-surface-hover)">
                <X aria-hidden="true" className="size-4" />
              </button>
            ) : (
              <button type="button" onClick={() => closeSearch(true)} aria-label="Close search" className="grid size-8 shrink-0 place-items-center rounded-full text-(--color-text-muted) hover:bg-(--color-surface-hover)">
                <X aria-hidden="true" className="size-4" />
              </button>
            )}
          </form>
          {(searchLoading || searchResults.length > 0 || searchText.trim().length >= 2) && (
            <div className="mt-2 max-h-64 overflow-y-auto overscroll-contain rounded-2xl border border-white/[0.08] bg-[#131318]/80 p-1.5 text-(--color-text-primary) shadow-[0_18px_55px_-24px_var(--color-background)] backdrop-blur-xl">
              {searchLoading ? <p className="px-3 py-3 text-sm text-(--color-text-muted)">Searching sneakers...</p> : searchResults.length > 0 ? searchResults.slice(0, 7).map((product) => (
                <button key={product.id} type="button" onClick={() => selectSearchResult(product.name)} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-(--color-surface-hover)">
                  <span className="min-w-0"><span className="block truncate text-sm font-medium">{product.name}</span><span className="mt-0.5 block truncate text-xs text-(--color-text-muted)">{product.brand} · {product.color}</span></span>
                  <span className="shrink-0 text-xs text-(--color-text-secondary)">R {Number(product.price || 0).toLocaleString("en-ZA")}</span>
                </button>
              )) : <p className="px-3 py-3 text-sm text-(--color-text-muted)">No matching sneakers found.</p>}
            </div>
          )}
        </div>
      )}
    </div>
  ) : null;

  return (
    <>
      <div className={`pointer-events-none z-50 ${pathname === "/" ? "relative inset-auto top-auto left-auto hidden translate-x-0 lg:flex" : headerRow ? "absolute inset-x-0 top-0 hidden h-full min-w-0 items-center justify-center lg:flex" : "fixed inset-x-0 top-4 hidden -translate-x-0 lg:flex lg:justify-center"}`}>
        <div ref={rootRef} className="pointer-events-auto relative isolate">
          {/* The floating pill stays out of page flow; only its labels grow during selection. */}
          {/* Keep the navbar and sidebar on the same global glass surface token. */}
          <nav
            aria-label="Main navigation"
            className={`relative z-20 flex w-max max-w-[calc(100vw-2rem)] items-center gap-1 rounded-full border ${productDetail ? "border-white/10 bg-[#131318]/75" : "border-white/[0.08] bg-[#131318]/80"} p-2 text-sm text-white shadow-[0_18px_55px_-24px_var(--color-background)] backdrop-blur-xl`}
          >
            {desktopItems.map(({ key, label, href, Icon }) => {
              const active = activeRouteKey === key;
              const expanded = isLabelVisible(key);
              return (
                <Link
                  key={key}
                  href={href}
                  transitionTypes={["slide-in"]}
                  onClick={() => { closeSearch(); setAccountOpen(false); }}
                  onPointerEnter={(event) => handleLabelPointerEnter(key, event)}
                  onPointerLeave={(event) => handleLabelPointerLeave(key, event)}
                  onFocus={(event) => revealLabelForKeyboardFocus(key, event)}
                  onBlur={() => setFocusedKey((current) => current === key ? null : current)}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-11 shrink-0 items-center gap-2 overflow-hidden rounded-full px-3 transition-colors ${active ? "bg-violet-500/20 text-violet-200" : "text-white/75 hover:bg-white/8 hover:text-white"}`}
                >
                  <Icon className={`size-5 shrink-0 transition-transform duration-200 ${active ? "scale-110" : ""}`} />
                  <span data-nav-label={key} className="nav-roll-label" aria-hidden={!expanded}>{label}</span>
                </Link>
              );
            })}

            {otherDesktopItems.filter(({ key }) => key !== "search" || searchSupported).map(({ key, label, href, Icon }) => {
              const active = key === "search" ? searchOpen : activeRouteKey === key;
              const expanded = isLabelVisible(key);
              const IconComponent = key === "search" && searchOpen ? X : Icon;
              const sharedClass = `relative flex h-11 shrink-0 items-center gap-2 overflow-hidden rounded-full px-3 transition-colors ${active ? "bg-violet-500/20 text-violet-200" : "text-white/75 hover:bg-white/8 hover:text-white"}`;

              if (key === "search") {
                return (
                  <button
                    key={key}
                    ref={searchButtonRef}
                    type="button"
                    onClick={() => searchOpen ? closeSearch() : openSearch()}
                    onPointerEnter={(event) => handleLabelPointerEnter(key, event)}
                    onPointerLeave={(event) => handleLabelPointerLeave(key, event)}
                    onFocus={(event) => revealLabelForKeyboardFocus(key, event)}
                    onBlur={() => setFocusedKey((current) => current === key ? null : current)}
                    aria-label={searchOpen ? "Close search" : "Open search"}
                    aria-expanded={searchOpen}
                    className={sharedClass}
                  >
                    <IconComponent className="size-5 shrink-0 transition-transform duration-200" />
                    <span data-nav-label={key} className="nav-roll-label" aria-hidden={!expanded}>{label}</span>
                  </button>
                );
              }

              return (
                <Link
                  key={key}
                  href={href}
                  transitionTypes={["slide-in"]}
                  onClick={() => { closeSearch(); setAccountOpen(false); }}
                  onPointerEnter={(event) => handleLabelPointerEnter(key, event)}
                  onPointerLeave={(event) => handleLabelPointerLeave(key, event)}
                  onFocus={(event) => revealLabelForKeyboardFocus(key, event)}
                  onBlur={() => setFocusedKey((current) => current === key ? null : current)}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  className={sharedClass}
                >
                  <span className="relative grid size-5 shrink-0 place-items-center">
                    <IconComponent className={`size-5 transition-transform duration-200 ${active ? "scale-110" : ""}`} />
                    {key === "cart" && cartCount > 0 && <span className="absolute -right-1.5 -top-1 grid min-w-4 place-items-center rounded-full bg-violet-400 px-1 text-[9px] font-bold leading-4 text-neutral-950">{cartCount > 99 ? "99+" : cartCount}</span>}
                  </span>
                  <span data-nav-label={key} className="nav-roll-label" aria-hidden={!expanded}>{label}</span>
                </Link>
              );
            })}

            <AccountDropDownMenu
              user={profile}
              desktopMode
              expanded={isDesktopViewport && accountOpen}
              labelExpanded={isLabelVisible("account")}
              onExpandedChange={handleAccountOpenChange}
              labelKey="account"
              onPointerEnter={(event) => handleLabelPointerEnter("account", event)}
              onPointerLeave={(event) => handleLabelPointerLeave("account", event)}
              onFocus={(event) => revealLabelForKeyboardFocus("account", event)}
              onBlur={() => setFocusedKey((current) => current === "account" ? null : current)}
            />
          </nav>

          {/* GSAP reveals this panel from beneath the higher-layer navigation pill. */}
          <div
            ref={searchPanelRef}
            aria-hidden={!searchOpen}
            inert={!searchOpen ? true : undefined}
            className={`absolute left-1/2 top-[calc(100%+10px)] z-50 w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 ${searchOpen ? "pointer-events-auto visible opacity-100" : "pointer-events-none invisible opacity-0"}`}
          >
            <form
              ref={searchSurfaceRef}
              role="search"
              onSubmit={(event) => { event.preventDefault(); selectSearchResult(searchText); }}
              className="mx-4 flex h-12 origin-top items-center gap-3 rounded-full border border-white/15 bg-neutral-950/95 px-4 text-white shadow-[0_12px_34px_-18px_rgba(0,0,0,0.85)] backdrop-blur-xl focus-within:border-violet-300/70"
            >
              <Search className="size-4 shrink-0 text-white/45" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchText}
                onChange={(event) => {
                  setSearchText(event.target.value);
                  setSearchResults([]);
                  setSearchLoading(false);
                }}
                placeholder="Search sneakers, brands, colours..."
                aria-label="Search sneakers"
                tabIndex={searchOpen ? 0 : -1}
                className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
              />
              {searchText && (
                <button type="button" onClick={() => { setSearchText(""); setSearchResults([]); searchInputRef.current?.focus(); }} aria-label="Clear search" className="grid size-7 place-items-center rounded-full text-white/55 hover:bg-white/10 hover:text-white">
                  <X className="size-4" />
                </button>
              )}
            </form>
            {(searchLoading || searchResults.length > 0 || searchText.trim().length >= 2) && (
              <div className="mx-4 mt-2 max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-white/10 bg-neutral-950/95 p-1.5 text-white shadow-xl">
                {searchLoading ? <p className="px-3 py-3 text-sm text-white/50">Searching sneakers...</p> : searchResults.length > 0 ? searchResults.slice(0, 7).map((product) => (
                  <button key={product.id} type="button" onClick={() => selectSearchResult(product.name)} className="flex w-full items-center justify-between gap-4 rounded-lg px-3 py-3 text-left transition-colors hover:bg-white/[0.08]">
                    <span className="min-w-0"><span className="block truncate text-sm font-medium">{product.name}</span><span className="mt-0.5 block truncate text-xs text-white/45">{product.brand} · {product.color}</span></span>
                    <span className="shrink-0 text-xs text-white/65">R {Number(product.price || 0).toLocaleString("en-ZA")}</span>
                  </button>
                )) : <p className="px-3 py-3 text-sm text-white/50">No matching sneakers found.</p>}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Keep the established text navigation on routes outside the shop. */}
      <div className={`${mobileShop ? "hidden" : "flex"} items-center lg:hidden`}>
        <div className="flex items-center gap-3 text-sm">
          {pathname !== "/trending" && <Link href="/trending" transitionTypes={["slide-in"]}>Trending</Link>}
          {pathname !== "/new-arrivals" && <Link href="/new-arrivals" transitionTypes={["slide-in"]}>New Arrivals</Link>}
          {pathname !== "/collections" && <Link href="/collections" transitionTypes={["slide-in"]}>Collections</Link>}
          {pathname !== "/shop" && <Link href="/shop" transitionTypes={["slide-in"]}>Shop</Link>}
          {pathname !== "/cart" && <Link href="/cart" transitionTypes={["slide-in"]} className="relative">Cart{cartCount > 0 && <sup className="ml-1 rounded-full bg-violet-500 px-1.5 py-0.5 text-[9px] text-white">{cartCount}</sup>}</Link>}
        </div>
        <div className="ml-3"><AccountDropDownMenu user={profile} /></div>
      </div>

      {mobileShop && (
        pathname !== "/" && isClient
          ? createPortal(mobileDockContent, document.body)
          : mobileDockContent
      )}
    </>
  );
};

export default NavLinks;
