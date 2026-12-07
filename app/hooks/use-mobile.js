import * as React from "react"

const MOBILE_BREAKPOINT = 768
const LG_BREAKPOINT = 1024

function useMaxWidthBreakpoint(breakpoint) {
  const subscribe = React.useCallback(
    (onStoreChange) => {
      const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`)
      mql.addEventListener("change", onStoreChange)
      return () => mql.removeEventListener("change", onStoreChange)
    },
    [breakpoint],
  )

  const getSnapshot = React.useCallback(
    () => window.matchMedia(`(max-width: ${breakpoint - 1}px)`).matches,
    [breakpoint],
  )

  return React.useSyncExternalStore(subscribe, getSnapshot, () => false)
}

export function useIsMobile() {
  return useMaxWidthBreakpoint(MOBILE_BREAKPOINT)
}

export function useIsBelowLg() {
  return useMaxWidthBreakpoint(LG_BREAKPOINT)
}
