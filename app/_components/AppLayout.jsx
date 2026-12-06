"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Header from "./Header";
import Main from "./Main";
import Sidebar from "./Sidebar";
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
  const sidebarPanelRef = usePanelRef();
  const sidebarAnimationTimeout = useRef(null);
  const isSidebarAnimatingRef = useRef(false);
  const sidebarCollapsedRef = useRef(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarTransitioning, setSidebarTransitioning] = useState(false);

  const handleSidebarResize = (size) => {
    if (isSidebarAnimatingRef.current) return;

    const isCollapsed = size.inPixels <= SIDEBAR_COLLAPSED_PANEL_WIDTH;
    sidebarCollapsedRef.current = isCollapsed;
    setSidebarCollapsed((current) => current === isCollapsed ? current : isCollapsed);
  };

  useEffect(() => () => clearTimeout(sidebarAnimationTimeout.current), []);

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

  if (pathName === "/") {
    return children;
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
            data-transitioning={sidebarTransitioning ? "true" : undefined}
            onResize={handleSidebarResize}
          >
            <Sidebar
              isCollapsed={sidebarCollapsed}
              isTransitioning={sidebarTransitioning}
              onToggleCollapse={toggleSidebar}
            />
          </ResizablePanel>
          <ResizablePanel
            id="products-resizable-panel"
            data-transitioning={sidebarTransitioning ? "true" : undefined}
            className="flex min-w-0 flex-col min-h-0"
          >
            <Header className="shrink-0" />
            <Main className="flex-1 overflow-y-auto custom-scrollbar bg-(--color-background) p-5">
              {children}
            </Main>
          </ResizablePanel>
        </ResizablePanelGroup>
      </Suspense>
    </div>
  );
};
export default AppLayout;
