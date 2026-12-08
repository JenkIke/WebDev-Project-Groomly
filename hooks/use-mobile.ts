/*
 * File: hooks/use-mobile.ts
 * Author: Evgeny Kutepov
 * Edited by: Harderick Dhillon
 * Date: 2026-12-05
 * Description: React hook that tells components whether the screen is phone-sized (under
 * 768px). It started as the file shadcn/ui generates for the sidebar and was
 * rewritten to use React's useSyncExternalStore. The input is the browser
 * window's width, watched with matchMedia. When the width crosses 768px,
 * every component using the hook re-renders with the new value; on the
 * server it always answers false. The output is true on phones and false on
 * tablets and computers.
 */
import * as React from "react"

const MOBILE_BREAKPOINT = 768
const QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

function subscribe(callback: () => void) {
  const mql = window.matchMedia(QUERY)
  mql.addEventListener("change", callback)
  return () => mql.removeEventListener("change", callback)
}

function getSnapshot() {
  return window.matchMedia(QUERY).matches
}

function getServerSnapshot() {
  return false
}

export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
