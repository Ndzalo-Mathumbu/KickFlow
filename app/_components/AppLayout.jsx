"use client";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import Header from "./Header";
import Main from "./Main";
import Sidebar from "./Sidebar";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "./UI/resizable";

const AppLayout = function ({ children }) {
  const pathName = usePathname();

  if (pathName === "/") {
    return children;
  }

  return (
    <div className="grid h-dvh ">
      {/* Sidebar uses useSearchParams(), which needs Suspense during prerendering. */}
      <Suspense fallback={null}>
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel defaultSize="23%" minSize={50} maxSize={320}>
            <Sidebar className="row-span-2" />
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel defaultSize="77%" className="flex flex-col min-h-0">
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
