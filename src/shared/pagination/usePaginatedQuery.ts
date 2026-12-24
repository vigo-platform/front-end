import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { PagedQuery, pageCount, pageRange, type PageLoader, type PageResult } from './paged-query'

/** Memoize load with useCallback; include all result-affecting filters/auth in its dependencies. */
export function usePaginatedQuery<T extends PageResult>(load: PageLoader<T>, options: { enabled?: boolean; revision?: string | number; initialPage?: number; initialData?: T; initialError?: unknown } = {}) {
  const { enabled = true, revision, initialPage = 0, initialData, initialError } = options
  const query = useMemo(() => new PagedQuery(load, enabled, initialPage, initialData, initialError), [load, enabled, revision, initialPage, initialData, initialError]) // eslint-disable-line react-hooks/exhaustive-deps
  const state = useSyncExternalStore(query.subscribe, query.getSnapshot, query.getSnapshot)
  useEffect(() => {
    if (enabled && !initialData && !initialError) void query.goTo(initialPage)
    return query.cancel
  }, [query, enabled, initialPage, initialData, initialError])
  return { ...state, page: state.data?.page ?? 0, totalPages: pageCount(state.data), range: pageRange(state.data), goTo: query.goTo, refresh: query.refresh, retry: query.retry }
}
