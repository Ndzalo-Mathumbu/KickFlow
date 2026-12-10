"use client";
import { Suspense, startTransition, useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Header from "./Header";
import Main from "./Main";
import Sidebar from "./Sidebar";
import { useIsBelowLg } from "../hooks/use-mobile";

const SIDEBAR_FALLBACK_COMMIT_MS = 230;

const AppLayout = function ({ children }) {
  const pathName = usePathname();
  const isMobile = useIsBelowLg();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  // Defer updating the non-animated layout spacer until after the GPU transform finishes
  // so closing/opening the sidebar never triggers a synchronous product-grid reflow mid-animation.
  const [layoutCollapsed, setLayoutCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const sidebarCollapsedRef = useRef(false);
  const layoutCommitTimerRef = useRef(null);
  const drawerRootRef = useRef(null);
  const drawerCloseButtonRef = useRef(null);
  const mobileFilterButtonRef = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.shopDrawerOpen = String(mobileDrawerOpen);
    return () => {
      delete document.documentElement.dataset.shopDrawerOpen;
    };
  }, [mobileDrawerOpen]);

  useEffect(() => () => clearTimeout(layoutCommitTimerRef.current), []);

  useEffect(() => {
    if (!mobileDrawerOpen || pathName !== "/shop" || !isMobile) return undefined;

    const main = document.getElementById("shop-scroll-container");
    const previousMainOverflow = main?.style.overflowY ?? "";
    const previousBodyOverflow = document.body.style.overflow;
    if (main) main.style.overflowY = "hidden";
    document.body.style.overflow = "hidden";

    const focusCloseButton = requestAnimationFrame(() => drawerCloseButtonRef.current?.focus());
    const handleDrawerKeyboard = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileDrawerOpen(false);
        requestAnimationFrame(() => mobileFilterButtonRef.current?.focus());
      }
      if (event.key !== "Tab") return;
      const focusable = drawerRootRef.current?.querySelectorAll(
        'button:not(:disabled), a[href], input:not(:disabled), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleDrawerKeyboard);

    return () => {
      cancelAnimationFrame(focusCloseButton);
      document.removeEventListener("keydown", handleDrawerKeyboard);
      // Defer restoring overflow by a frame so closing starts smoothly without synchronous scrollbar reflow.
      requestAnimationFrame(() => {
        if (main) main.style.overflowY = previousMainOverflow;
        document.body.style.overflow = previousBodyOverflow;
      });
    };
  }, [isMobile, mobileDrawerOpen, pathName]);

  const commitLayoutSpacer = useCallback(() => {
    clearTimeout(layoutCommitTimerRef.current);
    const target = sidebarCollapsedRef.current;
    startTransition(() => {
      setLayoutCollapsed((current) => (current === target ? current : target));
    });
  }, []);

  const toggleSidebar = useCallback(() => {
    const nextCollapsed = !sidebarCollapsedRef.current;
    sidebarCollapsedRef.current = nextCollapsed;
    setSidebarCollapsed(nextCollapsed);

    clearTimeout(layoutCommitTimerRef.current);
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
      setLayoutCollapsed(nextCollapsed);
      return;
    }

    // Fallback commit in case transitionend does not fire (e.g. tab backgrounded).
    layoutCommitTimerRef.current = setTimeout(commitLayoutSpacer, SIDEBAR_FALLBACK_COMMIT_MS);
  }, [commitLayoutSpacer]);

  const closeMobileDrawer = useCallback(() => {
    setMobileDrawerOpen(false);
  }, []);

  const toggleMobileDrawer = useCallback(() => {
    window.dispatchEvent(new Event("kickflow:close-edge-panel"));
    setMobileDrawerOpen((open) => !open);
  }, []);

  useEffect(() => {
    const open = () => setMobileDrawerOpen(true);
    window.addEventListener("kickflow:open-shop-filters", open);
    return () => window.removeEventListener("kickflow:open-shop-filters", open);
  }, []);

  if (pathName === "/shop" && isMobile) {
    return (
      <div className="flex h-dvh w-full min-w-0 max-w-[100vw] flex-col overflow-hidden">
        <Suspense fallback={null}>
          <Header
            className="shrink-0"
            mobileFilterOpen={mobileDrawerOpen}
            onToggleMobileFilters={toggleMobileDrawer}
            mobileFilterButtonRef={mobileFilterButtonRef}
          />
          <Main id="shop-scroll-container" className="min-h-0 min-w-0 w-full max-w-full flex-1 overflow-y-auto custom-scrollbar bg-(--color-background) p-3 pb-24">
            {children}
          </Main>
          <div
            ref={drawerRootRef}
            aria-hidden={!mobileDrawerOpen}
            className={`fixed inset-0 z-[70] lg:hidden ${mobileDrawerOpen ? "pointer-events-auto" : "pointer-events-none"}`}
          >
            {/* Solid opacity-only dimming backdrop (no backdrop-blur) responds immediately on pointerdown */}
            <button
              type="button"
              aria-label="Close filters"
              aria-hidden="true"
              tabIndex={-1}
              onPointerDown={(event) => {
                event.preventDefault();
                closeMobileDrawer();
              }}
              onClick={closeMobileDrawer}
              className={`absolute inset-0 z-[70] bg-black/75 transition-opacity ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[opacity] motion-reduce:transition-none ${
                mobileDrawerOpen
                  ? "pointer-events-auto opacity-100 duration-220"
                  : "pointer-events-none opacity-0 duration-160"
              }`}
            />
            <div
              id="mobile-shop-filter-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Shop filters"
              inert={!mobileDrawerOpen ? true : undefined}
              className={`absolute inset-x-0 bottom-0 z-[80] h-[min(88dvh,760px)] transition-[transform,opacity] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[transform,opacity] motion-reduce:transition-none ${
                mobileDrawerOpen
                  ? "pointer-events-auto opacity-100 duration-280 [transform:translate3d(0,0,0)]"
                  : "pointer-events-none opacity-0 duration-180 [transform:translate3d(0,100%,0)]"
              }`}
            >
              <Sidebar
                mobileDrawer
                mobileCloseButtonRef={drawerCloseButtonRef}
                onCloseMobileDrawer={closeMobileDrawer}
              />
            </div>
          </div>
        </Suspense>
      </div>
    );
  }

  if (pathName === "/") {
    return (
      <div className="min-h-dvh w-full min-w-0">
        <Suspense fallback={null}>
          <Header />
        </Suspense>
        <Main className="h-dvh w-full min-w-0 overflow-hidden bg-transparent p-0">{children}</Main>
      </div>
    );
  }

  if (pathName.startsWith("/shop/")) {
    return (
      <div className="relative h-dvh min-w-0 overflow-hidden">
        <Suspense fallback={null}>
          <Header />
          <Main className="h-full min-h-0 min-w-0 overflow-y-auto custom-scrollbar bg-(--color-background) p-5">
            {children}
          </Main>
        </Suspense>
      </div>
    );
  }

  if (pathName !== "/shop") {
    return (
      <div className="flex h-dvh min-w-0 flex-col overflow-hidden">
        <Suspense fallback={null}>
          <Header className="shrink-0" />
          <Main className="min-h-0 min-w-0 flex-1 overflow-y-auto custom-scrollbar bg-(--color-background) p-5">
            {children}
          </Main>
        </Suspense>
      </div>
    );
  }

  return (
    <div className="relative flex h-dvh w-full min-w-0 overflow-hidden bg-(--color-background)">
      {/* Sidebar uses useSearchParams(), which needs Suspense during prerendering. */}
      <Suspense fallback={null}>
        {/* Post-transition static spacer avoids layout reflows while the sidebar GPU-slides closed or open. */}
        <div
          aria-hidden="true"
          className={`hidden shrink-0 lg:block ${layoutCollapsed ? "w-[92px]" : "w-[300px]"}`}
        />

        {/* Fixed GPU-composited sidebar container; pointer-events-none so closed region never blocks clicks. */}
        <div className="pointer-events-none fixed inset-y-0 left-0 z-40 hidden w-[300px] lg:block">
          <Sidebar
            isCollapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebar}
            onCollapseTransitionEnd={commitLayoutSpacer}
          />
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Header
            className="shrink-0"
            mobileFilterOpen={mobileDrawerOpen}
            onToggleMobileFilters={toggleMobileDrawer}
            mobileFilterButtonRef={mobileFilterButtonRef}
          />
          <Main
            id="shop-scroll-container"
            className="flex-1 overflow-y-auto custom-scrollbar bg-(--color-background) p-3 md:p-5"
          >
            {children}
          </Main>
        </div>
      </Suspense>
    </div>
  );
};
export default AppLayout;
