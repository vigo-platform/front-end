import { ApiError } from '../../shared/api/client'
import { canManageCatalogItem } from './catalog-model'
import type { CatalogItem, CatalogPage } from './types'

export const CATALOG_PAGE_SIZE = 20
export const CATALOG_SCAN_SIZE = 100
export type CatalogScope = 'all' | 'own'

type LoadPage = (page: number, signal: AbortSignal, size: number) => Promise<CatalogPage>

/**
 * The catalog API has no ownership filter. For the personal view only, read
 * the complete filtered result in larger batches, then paginate the owned
 * rows locally. Never mistake a page of GLOBAL items for an empty library.
 * The snapshot belongs to one mounted query (token, kind, filters, revision).
 */
export function createCatalogPageLoader(scope: CatalogScope, read: LoadPage) {
  let owned: CatalogItem[] | undefined
  return async (page: number, signal: AbortSignal): Promise<CatalogPage> => {
    if (scope === 'all') return read(page, signal, CATALOG_PAGE_SIZE)
    if (!owned) {
      const first = await read(0, signal, CATALOG_SCAN_SIZE)
      signal.throwIfAborted()
      const seen = new Set<number>()
      const rows: CatalogItem[] = []
      const collect = (data: CatalogPage, expectedPage: number) => {
        if (data.page !== expectedPage || data.size !== first.size || data.totalElements !== first.totalElements ||
          data.content.length !== Math.max(0, Math.min(first.size, first.totalElements - expectedPage * first.size))) {
          throw new ApiError(null, 'INVALID_PROGRAM_RESPONSE', 502, null)
        }
        for (const item of data.content) {
          if (seen.has(item.id)) throw new ApiError(null, 'INVALID_PROGRAM_RESPONSE', 502, null)
          seen.add(item.id)
          if (canManageCatalogItem(item)) rows.push(item)
        }
      }
      collect(first, 0)
      for (let index = 1; index < first.totalPages; index++) {
        const data = await read(index, signal, CATALOG_SCAN_SIZE)
        signal.throwIfAborted()
        collect(data, index)
      }
      signal.throwIfAborted()
      owned = rows
    }
    const totalElements = owned.length
    const totalPages = Math.ceil(totalElements / CATALOG_PAGE_SIZE)
    const actualPage = Math.min(page, Math.max(0, totalPages - 1))
    return { page: actualPage, size: CATALOG_PAGE_SIZE, totalPages, totalElements,
      content: owned.slice(actualPage * CATALOG_PAGE_SIZE, (actualPage + 1) * CATALOG_PAGE_SIZE) }
  }
}
