"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Header from "./Header";
import Main from "./Main";
import Sidebar from "./Sidebar";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "./UI/resizable";
import { usePanelRef } from "react-resizable-panels";

const AppLayout = function ({ children }) {
  const pathName = usePathname();
  const sidebarPanelRef = usePanelRef();
  const expandedSidebarSize = useRef(null);
  const sidebarAnimationTimeout = useRef(null);
  const isSidebarAnimatingRef = useRef(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarTransitioning, setSidebarTransitioning] = useState(false);

  const handleSidebarResize = (size) => {
    if (isSidebarAnimatingRef.current) return;

    const isCollapsed = size.inPixels <= 64;
    setSidebarCollapsed((current) => current === isCollapsed ? current : isCollapsed);
    if (!isCollapsed) expandedSidebarSize.current = size.inPixels;
  };

  useEffect(() => () => clearTimeout(sidebarAnimationTimeout.current), []);

  const toggleSidebar = () => {
    const panel = sidebarPanelRef.current;
    if (!panel || sidebarTransitioning) return;

    const shouldCollapse = !sidebarCollapsed;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const duration = prefersReducedMotion ? 0 : 380;

    if (shouldCollapse) {
      expandedSidebarSize.current = panel.getSize().inPixels;
      setSidebarCollapsed(true);
    }

    isSidebarAnimatingRef.current = true;
    setSidebarTransitioning(true);
    panel.resize(
      shouldCollapse ? 56 : expandedSidebarSize.current ?? "23%",
    );

    clearTimeout(sidebarAnimationTimeout.current);
    sidebarAnimationTimeout.current = setTimeout(() => {
      isSidebarAnimatingRef.current = false;
      setSidebarCollapsed(shouldCollapse);
      setSidebarTransitioning(false);
      if (!shouldCollapse) expandedSidebarSize.current = panel.getSize().inPixels;
    }, duration);
  };

  if (pathName === "/") {
    return children;
  }

  return (
    <div className="grid h-dvh ">
      {/* Sidebar uses useSearchParams(), which needs Suspense during prerendering. */}
      <Suspense fallback={null}>
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel
            panelRef={sidebarPanelRef}
            defaultSize="23%"
            minSize={50}
            maxSize={320}
            id="sidebar-resizable-panel"
            data-transitioning={sidebarTransitioning ? "true" : undefined}
            onResize={handleSidebarResize}
          >
            <Sidebar
              className="row-span-2"
              isCollapsed={sidebarCollapsed}
              isTransitioning={sidebarTransitioning}
              onToggleCollapse={toggleSidebar}
            />
          </ResizablePanel>
          <ResizableHandle withHandle disabled={sidebarTransitioning} />
          <ResizablePanel
            id="products-resizable-panel"
            data-transitioning={sidebarTransitioning ? "true" : undefined}
            defaultSize="77%"
            className="flex flex-col min-h-0"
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
