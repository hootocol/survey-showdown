import { useSyncExternalStore } from 'react'

/** Hash routes (PLAN D14): GitHub Pages has no SPA fallback, so routes live after `#`. */
export const Route = {
  HOST: 'host',
  BOARD: 'board',
  LIBRARY: 'library',
  SETTINGS: 'settings',
  /** A family's phone buzzer, with its room after a slash (D50). */
  BUZZ: 'buzz',
} as const
export type RouteId = (typeof Route)[keyof typeof Route]

const ROUTE_IDS: readonly string[] = Object.values(Route)

export function routeHref(route: RouteId): string {
  return `#/${route}`
}

function routeFromHash(hash: string): RouteId {
  const name = hash.replace(/^#\/?/, '').split('/')[0]
  return ROUTE_IDS.includes(name) ? (name as RouteId) : Route.HOST
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useHashRoute(): RouteId {
  return useSyncExternalStore(subscribe, () =>
    routeFromHash(window.location.hash),
  )
}
