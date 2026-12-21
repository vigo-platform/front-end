import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { PagedQuery, pageCount, pageRange, type PageLoader, type PageResult } from './paged-query'

/** Memoize load with useCallback; include all result-affecting filters/auth in its dependencies. */
export function usePaginatedQuery<T extends PageResult>(load: PageLoader<T>, options: { enabled?: boolean; revision?: string | number } = {}) {
  const { enabled = true, revision } = options
  const query = useMemo(() => new PagedQuery(load, enabled), [load, enabled, revision]) // eslint-disable-line react-hooks/exhaustive-deps
  const state = useSyncExternalStore(query.subscribe, query.getSnapshot, query.getSnapshot)
  useEffect(() => {
    if (enabled) void query.goTo(0)
    return query.cancel
  }, [query, enabled])
  return { ...state, page: state.data?.page ?? 0, totalPages: pageCount(state.data), range: pageRange(state.data), goTo: query.goTo, refresh: query.refresh, retry: query.retry }
}
