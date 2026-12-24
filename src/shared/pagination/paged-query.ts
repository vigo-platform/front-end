/** One cache per mounted list and effective query. Never persist authenticated data. */
export type PageResult = { page: number; totalPages: number; totalElements?: number } | { page: number; total_pages: number; total_elements?: number }
export const pageCount = (data?: PageResult) => data ? ('totalPages' in data ? data.totalPages : data.total_pages) : 0
const elementCount = (data: PageResult) => 'totalPages' in data ? data.totalElements : data.total_elements
export interface PageRange { from: number; to: number; total: number }
export function pageRange(data?: PageResult & { size?: number; content?: readonly unknown[]; items?: readonly unknown[] }): PageRange | undefined {
  if (!data) return
  const total = elementCount(data)
  const size = data.size
  const count = (data.content ?? data.items)?.length
  if (total === undefined || !Number.isSafeInteger(total) || total <= 0 || size === undefined || !Number.isSafeInteger(size) || size <= 0 || !count) return
  const from = data.page * size + 1
  if (from > total) return
  return { from, to: Math.min(total, from + count - 1), total }
}
function validatePage(data: PageResult) {
  if (!data || !Number.isSafeInteger(data.page) || data.page < 0 || !Number.isSafeInteger(pageCount(data)) || pageCount(data) < 0) throw new Error('Invalid page response')
}
export type PageLoader<T> = (page: number, signal: AbortSignal) => Promise<T>
export type PageSnapshot<T> = { data?: T; loading: boolean; pendingPage: number | null; error: unknown; failedPage: number | null }

export class PagedQuery<T extends PageResult> {
  private cache = new Map<number, T>()
  private listeners = new Set<() => void>()
  private request?: AbortController
  private state: PageSnapshot<T>
  private load: PageLoader<T>
  constructor(load: PageLoader<T>, enabled = true, initialPage = 0, initialData?: T, initialError?: unknown) {
    this.load = load
    if (initialData) this.cache.set(initialData.page, initialData)
    this.state = initialData ? { data: initialData, loading: false, pendingPage: null, error: null, failedPage: null }
      : initialError ? { loading: false, pendingPage: null, error: initialError, failedPage: initialPage }
        : { loading: enabled, pendingPage: enabled ? initialPage : null, error: null, failedPage: null }
  }
  getSnapshot = () => this.state
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  private publish(state: PageSnapshot<T>) { this.state = state; this.listeners.forEach(listener => listener()) }
  cancel = () => { this.request?.abort(); this.request = undefined }
  goTo = async (target: number, force = false): Promise<void> => {
    if (!Number.isSafeInteger(target) || target < 0) return
    if (!force && this.request && this.state.pendingPage === target) return
    if (!force && this.state.data && target >= Math.max(1, pageCount(this.state.data))) return
    const cached = !force && this.cache.get(target)
    this.cancel()
    if (cached) { this.publish({ data: cached, loading: false, pendingPage: null, error: null, failedPage: null }); return }
    const controller = new AbortController()
    this.request = controller
    const current = () => this.request === controller && !controller.signal.aborted
    this.publish({ ...this.state, loading: true, pendingPage: target, error: null, failedPage: null })
    try {
      // StrictMode can cancel an effect before a request is actually sent.
      await Promise.resolve()
      if (!current()) return
      let data = await this.load(target, controller.signal)
      if (!current()) return
      validatePage(data)
      const expected = Math.min(target, Math.max(0, pageCount(data) - 1))
      if (target !== expected) {
        this.cache.clear()
        if (data.page !== expected) data = await this.load(expected, controller.signal)
      }
      if (!current()) return
      validatePage(data)
      if (data.page !== expected || data.page >= Math.max(1, pageCount(data))) throw new Error('Unexpected page response')
      // A server-side addition/removal may shift records across cached pages.
      const previous = this.state.data
      if (previous && (pageCount(previous) !== pageCount(data) || elementCount(previous) !== elementCount(data))) this.cache.clear()
      this.cache.set(data.page, data)
      this.publish({ data, loading: false, pendingPage: null, error: null, failedPage: null })
    } catch (error) {
      if (current()) this.publish({ ...this.state, loading: false, pendingPage: null, error, failedPage: target })
    } finally { if (this.request === controller) this.request = undefined }
  }
  retry = () => this.goTo(this.state.failedPage ?? this.state.data?.page ?? 0, true)
  refresh = (page = this.state.data?.page ?? 0) => { this.cache.clear(); return this.goTo(page, true) }
}

export function pageNumbers(page: number, total: number): (number | string)[] {
  if (total <= 0) return []
  if (total <= 7) return Array.from({ length: total }, (_, index) => index)
  if (page <= 3) return [0, 1, 2, 3, 4, 'gap-end', total - 1]
  if (page >= total - 4) return [0, 'gap-start', total - 5, total - 4, total - 3, total - 2, total - 1]
  return [0, 'gap-start', page - 1, page, page + 1, 'gap-end', total - 1]
}
