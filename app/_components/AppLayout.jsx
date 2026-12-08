"use client";
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import Header from "./Header";
import Main from "./Main";
import Sidebar from "./Sidebar";
import MobileFilterSummary from "./MobileFilterSummary";
import { useIsBelowLg } from "../hooks/use-mobile";
import {
  ResizablePanel,
  ResizablePanelGroup,
} from "./UI/resizable";
import { usePanelRef } from "react-resizable-panels";

const SIDEBAR_EXPANDED_PANEL_WIDTH = 300;
const SIDEBAR_COLLAPSED_PANEL_WIDTH = 92;
const SIDEBAR_TRANSITION_DURATION_MS = 360;

const AppLayout = function ({ children }) {
  const pathName = usePathname();
  const isMobile = useIsBelowLg();
  const sidebarPanelRef = usePanelRef();
  const sidebarAnimationTimeout = useRef(null);
  const isSidebarAnimatingRef = useRef(false);
  const sidebarCollapsedRef = useRef(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarTransitioning, setSidebarTransitioning] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const drawerRootRef = useRef(null);
  const drawerBackdropRef = useRef(null);
  const drawerPanelRef = useRef(null);
  const drawerCloseButtonRef = useRef(null);
  const mobileFilterButtonRef = useRef(null);
  const topLineRef = useRef(null);
  const middleLineRef = useRef(null);
  const bottomLineRef = useRef(null);
  const drawerAnimationRef = useRef(null);
  const drawerAnimationContextRef = useRef(null);
  const drawerInitializedRef = useRef(false);

  const handleSidebarResize = (size) => {
    if (isSidebarAnimatingRef.current) return;

    const isCollapsed = size.inPixels <= SIDEBAR_COLLAPSED_PANEL_WIDTH;
    sidebarCollapsedRef.current = isCollapsed;
    setSidebarCollapsed((current) => current === isCollapsed ? current : isCollapsed);
  };

  useEffect(() => () => clearTimeout(sidebarAnimationTimeout.current), []);

  useEffect(() => {
    document.documentElement.dataset.shopDrawerOpen = String(mobileDrawerOpen);
    return () => { delete document.documentElement.dataset.shopDrawerOpen; };
  }, [mobileDrawerOpen]);

  useLayoutEffect(() => {
    const context = gsap.context(() => {});
    drawerAnimationContextRef.current = context;
    return () => {
      drawerAnimationRef.current?.kill();
      context.revert();
      drawerAnimationContextRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (pathName !== "/shop" || !isMobile) {
      drawerAnimationRef.current?.kill();
      drawerInitializedRef.current = false;
      return;
    }
    const panel = drawerPanelRef.current;
    const backdrop = drawerBackdropRef.current;
    const lines = [topLineRef.current, middleLineRef.current, bottomLineRef.current].filter(Boolean);
    const context = drawerAnimationContextRef.current;
    if (!panel || !backdrop || lines.length !== 3 || !context) return;

    const normalLines = [
      { x1: 5, y1: 6, x2: 19, y2: 6 },
      { x1: 5, y1: 12, x2: 19, y2: 12 },
      { x1: 5, y1: 18, x2: 19, y2: 18 },
    ];
    const upArrow = [
      { x1: 6, y1: 14, x2: 12, y2: 8 },
      { x1: 12, y1: 20, x2: 12, y2: 8 },
      { x1: 18, y1: 14, x2: 12, y2: 8 },
    ];
    const downArrow = [
      { x1: 6, y1: 10, x2: 12, y2: 16 },
      { x1: 12, y1: 4, x2: 12, y2: 16 },
      { x1: 18, y1: 10, x2: 12, y2: 16 },
    ];

    context.add(() => {
      drawerAnimationRef.current?.kill();
      gsap.killTweensOf([panel, backdrop, ...lines]);
      const setLinePositions = (positions) => {
        lines.forEach((line, index) => gsap.set(line, { attr: positions[index] }));
      };
      if (!drawerInitializedRef.current) {
        // Establish the off-screen resting state before the first mobile paint.
        gsap.set(panel, { y: "100%" });
        gsap.set(backdrop, { autoAlpha: 0 });
        setLinePositions(normalLines);
        drawerInitializedRef.current = true;
        if (!mobileDrawerOpen) return;
      }
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const arrow = mobileDrawerOpen ? upArrow : downArrow;

      if (reduceMotion) {
        gsap.set(panel, { y: mobileDrawerOpen ? 0 : "100%" });
        gsap.set(backdrop, { autoAlpha: mobileDrawerOpen ? 1 : 0 });
        setLinePositions(mobileDrawerOpen ? arrow : normalLines);
        if (!mobileDrawerOpen) requestAnimationFrame(() => mobileFilterButtonRef.current?.focus());
        return;
      }

      const timeline = gsap.timeline({ defaults: { overwrite: "auto" } });
      if (mobileDrawerOpen) {
        timeline
          .to(backdrop, { autoAlpha: 1, duration: 0.22, ease: "power2.out" }, 0)
          .to(panel, { y: 0, duration: 0.46, ease: "power3.out" }, 0);
        lines.forEach((line, index) => {
          timeline.to(line, { attr: upArrow[index], duration: 0.24, ease: "power2.out" }, 0.02);
        });
      } else {
        lines.forEach((line, index) => {
          timeline.to(line, { attr: downArrow[index], duration: 0.16, ease: "power2.inOut" }, 0);
        });
        timeline
          .to(panel, { y: "100%", duration: 0.4, ease: "power3.inOut" }, 0.03)
          .to(backdrop, { autoAlpha: 0, duration: 0.28, ease: "power2.in" }, 0.04)
          .add(() => {
            setLinePositions(normalLines);
            requestAnimationFrame(() => mobileFilterButtonRef.current?.focus());
          });
      }
      drawerAnimationRef.current = timeline;
    });
  }, [isMobile, mobileDrawerOpen, pathName, topLineRef, middleLineRef, bottomLineRef]);

  useEffect(() => {
    if (!mobileDrawerOpen || pathName !== "/shop" || !isMobile) return undefined;

    const main = document.getElementById("shop-scroll-container");
    const previousMainOverflow = main?.style.overflowY;
    const previousBodyOverflow = document.body.style.overflow;
    if (main) main.style.overflowY = "hidden";
    document.body.style.overflow = "hidden";

    const focusCloseButton = requestAnimationFrame(() => drawerCloseButtonRef.current?.focus());
    const handleDrawerKeyboard = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileDrawerOpen(false);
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
      } else if (!event.shiftKey && (
        document.activeElement === last ||
        document.activeElement === focusable[focusable.length - 1]
      )) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleDrawerKeyboard);

    return () => {
      cancelAnimationFrame(focusCloseButton);
      document.removeEventListener("keydown", handleDrawerKeyboard);
      if (main) main.style.overflowY = previousMainOverflow;
      document.body.style.overflow = previousBodyOverflow;
    };
  }, [isMobile, mobileDrawerOpen, pathName]);

  const toggleSidebar = () => {
    const panel = sidebarPanelRef.current;
    if (!panel) return;

    const shouldCollapse = !sidebarCollapsedRef.current;
    sidebarCollapsedRef.current = shouldCollapse;
    setSidebarCollapsed(shouldCollapse);
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const targetWidth = shouldCollapse
      ? SIDEBAR_COLLAPSED_PANEL_WIDTH
      : SIDEBAR_EXPANDED_PANEL_WIDTH;
    const duration = prefersReducedMotion ? 0 : SIDEBAR_TRANSITION_DURATION_MS;

    isSidebarAnimatingRef.current = true;
    setSidebarTransitioning(true);
    panel.resize(targetWidth);

    clearTimeout(sidebarAnimationTimeout.current);
    sidebarAnimationTimeout.current = setTimeout(() => {
      // Re-apply the target after the CSS flex transition so the slot ends at an exact width.
      panel.resize(targetWidth);
      isSidebarAnimatingRef.current = false;
      setSidebarTransitioning(false);
    }, duration);
  };

  const toggleMobileDrawer = () => {
    window.dispatchEvent(new Event("kickflow:close-edge-panel"));
    setMobileDrawerOpen((open) => !open);
  };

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
            topLineRef={topLineRef}
            middleLineRef={middleLineRef}
            bottomLineRef={bottomLineRef}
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
            <button
              ref={drawerBackdropRef}
              type="button"
              aria-label="Close filters"
              aria-hidden="true"
              tabIndex={-1}
              onClick={() => setMobileDrawerOpen(false)}
              className={`absolute inset-0 z-[70] bg-(--color-background)/75 opacity-0 backdrop-blur-sm ${mobileDrawerOpen ? "pointer-events-auto" : "pointer-events-none"}`}
            />
            <div
              ref={drawerPanelRef}
              id="mobile-shop-filter-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Shop filters"
              inert={!mobileDrawerOpen}
              className="absolute inset-x-0 bottom-0 z-[80] h-[min(88dvh,760px)]"
            >
              <Sidebar
                mobileDrawer
                mobileCloseButtonRef={drawerCloseButtonRef}
                onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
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
    <div className="grid h-dvh ">
      {/* Sidebar uses useSearchParams(), which needs Suspense during prerendering. */}
      <Suspense fallback={null}>
        {/* This panel group only allocates sidebar/product widths; the Sidebar owns its floating surface. */}
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel
            panelRef={sidebarPanelRef}
            defaultSize={SIDEBAR_EXPANDED_PANEL_WIDTH}
            minSize={SIDEBAR_COLLAPSED_PANEL_WIDTH}
            maxSize={SIDEBAR_EXPANDED_PANEL_WIDTH}
            groupResizeBehavior="preserve-pixel-size"
            id="sidebar-resizable-panel"
            className={pathName === "/shop" ? "hidden lg:block" : "hidden"}
            data-transitioning={sidebarTransitioning ? "true" : undefined}
            onResize={handleSidebarResize}
          >
            {pathName === "/shop" && !isMobile && (
              <Sidebar
                isCollapsed={sidebarCollapsed}
                isTransitioning={sidebarTransitioning}
                onToggleCollapse={toggleSidebar}
              />
            )}
          </ResizablePanel>
          <ResizablePanel
            id="products-resizable-panel"
            data-transitioning={sidebarTransitioning ? "true" : undefined}
            className={`flex min-w-0 flex-col min-h-0 ${pathName === "/shop" ? "max-lg:!flex-1" : ""}`}
          >
            <Header
              className="shrink-0"
              mobileFilterOpen={mobileDrawerOpen}
              onToggleMobileFilters={toggleMobileDrawer}
              topLineRef={topLineRef}
              middleLineRef={middleLineRef}
              bottomLineRef={bottomLineRef}
              mobileFilterButtonRef={mobileFilterButtonRef}
            />
            <Main id={pathName === "/shop" ? "shop-scroll-container" : undefined} className={`flex-1 overflow-y-auto custom-scrollbar ${pathName === "/" ? "bg-transparent p-0" : `bg-(--color-background) ${pathName === "/shop" ? "p-3 md:p-5" : "p-5"}`}`}>
              {children}
            </Main>
          </ResizablePanel>
        </ResizablePanelGroup>
      </Suspense>
    </div>
  );
};
export default AppLayout;
