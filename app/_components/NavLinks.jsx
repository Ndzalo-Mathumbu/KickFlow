"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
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
} from "lucide-react";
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

const NavLinks = function () {
  const pathname = usePathname();
  const router = useRouter();
  const rootRef = useRef(null);
  const searchPanelRef = useRef(null);
  const searchInputRef = useRef(null);
  const searchButtonRef = useRef(null);
  const searchSurfaceRef = useRef(null);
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

  const activeRouteKey = desktopItems.find((item) =>
    pathname === item.href || pathname.startsWith(`${item.href}/`),
  )?.key ?? (pathname === "/cart" || pathname.startsWith("/cart/") ? "cart" : null);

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
    const panel = searchPanelRef.current;
    const surface = searchSurfaceRef.current;
    if (!panel || !surface || !animationContext.current) return;

    animationContext.current.add(() => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      searchTimelineRef.current?.kill();
      gsap.killTweensOf(surface);

      if (reduceMotion) {
        gsap.set(panel, {
          autoAlpha: searchOpen ? 1 : 0,
          pointerEvents: searchOpen ? "auto" : "none",
        });
        gsap.set(surface, { y: 0, scaleX: 1, autoAlpha: searchOpen ? 1 : 0 });
        return;
      }

      if (searchOpen) {
        gsap.set(panel, { autoAlpha: 1, pointerEvents: "auto" });
        // Animate the input surface, not its transparent positioning wrapper.
        searchTimelineRef.current = gsap.timeline({ defaults: { overwrite: "auto" } })
          .fromTo(surface,
            { y: -22, scaleX: 0.94, autoAlpha: 0, transformOrigin: "center top" },
            { y: 0, scaleX: 0.94, autoAlpha: 1, duration: 0.16, ease: "power2.out" },
          )
          .to(surface, { scaleX: 1, duration: 0.18, ease: "power2.out" });
      } else {
        gsap.set(panel, { pointerEvents: "none" });
        searchTimelineRef.current = gsap.timeline({
          defaults: { overwrite: "auto" },
          onComplete: () => gsap.set(panel, { autoAlpha: 0 }),
        }).to(surface, { y: -22, scaleX: 0.94, autoAlpha: 0, duration: 0.18, ease: "power2.in" });
      }
    });
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return undefined;
    const focusFrame = requestAnimationFrame(() => searchInputRef.current?.focus());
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
    if (restoreFocus) requestAnimationFrame(() => searchButtonRef.current?.focus());
  }, []);

  const openSearch = useCallback(() => {
    setAccountOpen(false);
    setSearchOpen(true);
  }, []);

  useEffect(() => {
    const handleKeyboard = (event) => {
      if (event.key === "Escape" && searchOpen) {
        event.preventDefault();
        closeSearch(true);
        return;
      }

      if (event.key === "/" && !searchOpen && !isEditableTarget(event.target)) {
        event.preventDefault();
        openSearch();
      }
    };

    document.addEventListener("keydown", handleKeyboard);
    return () => document.removeEventListener("keydown", handleKeyboard);
  }, [searchOpen, closeSearch, openSearch]);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (searchOpen && rootRef.current && !rootRef.current.contains(event.target)) {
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
    setAccountOpen(open);
  };

  return (
    <>
      <div className="fixed left-1/2 top-4 z-[70] hidden -translate-x-1/2 md:block">
        <div ref={rootRef} className="relative isolate">
          {/* The floating pill stays out of page flow; only its labels grow during selection. */}
          {/* Keep the navbar and sidebar on the same global glass surface token. */}
          <nav
            aria-label="Main navigation"
            className="relative z-20 flex w-max max-w-[calc(100vw-2rem)] items-center gap-1 rounded-full border border-(--color-border)/70 bg-(--color-surface-secondary)/72 p-2 text-sm text-white shadow-[0_18px_55px_-24px_var(--color-background)] backdrop-blur-md"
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

            {otherDesktopItems.map(({ key, label, href, Icon }) => {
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
              expanded={accountOpen}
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
            inert={!searchOpen}
            className="pointer-events-none invisible absolute left-1/2 top-[calc(100%+10px)] z-10 w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 opacity-0"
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

      {/* Keep the established text navigation and header search on mobile. */}
      <div className="flex items-center md:hidden">
        <div className="flex items-center gap-3 text-sm">
          {pathname !== "/trending" && <Link href="/trending" transitionTypes={["slide-in"]}>Trending</Link>}
          {pathname !== "/new-arrivals" && <Link href="/new-arrivals" transitionTypes={["slide-in"]}>New Arrivals</Link>}
          {pathname !== "/collections" && <Link href="/collections" transitionTypes={["slide-in"]}>Collections</Link>}
          {pathname !== "/shop" && <Link href="/shop" transitionTypes={["slide-in"]}>Shop</Link>}
          {pathname !== "/cart" && <Link href="/cart" transitionTypes={["slide-in"]} className="relative">Cart{cartCount > 0 && <sup className="ml-1 rounded-full bg-violet-500 px-1.5 py-0.5 text-[9px] text-white">{cartCount}</sup>}</Link>}
        </div>
        <div className="ml-3"><AccountDropDownMenu user={profile} /></div>
      </div>
    </>
  );
};

export default NavLinks;
