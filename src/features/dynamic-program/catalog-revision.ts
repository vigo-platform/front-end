import { useSyncExternalStore } from 'react'
import type { CatalogKind } from './types'

// Only an invalidation counter, never any authenticated catalog data or token.
const revisions: Record<CatalogKind, number> = { exercises: 0, foods: 0, supplements: 0 }
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export function invalidateCatalog(kind: CatalogKind) {
  revisions[kind]++
  listeners.forEach(listener => listener())
}
export function useCatalogRevision(kind: CatalogKind) {
  return useSyncExternalStore(subscribe, () => revisions[kind], () => 0)
}
