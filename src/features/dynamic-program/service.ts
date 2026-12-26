import { ApiError, apiRequest } from '../../shared/api/client'
import type { AthleteProgram, CatalogKind, CatalogPage, DraftSaved, DraftView, ProgramOverview, PublishResult, RevisionDetail, RevisionList, SaveDraftRequest } from './types'

const coachPath = (id: number) => `/api/v1/coaches/me/subscriptions/${encodeURIComponent(id)}/program`
const auth = (token: string, signal?: AbortSignal) => ({ cache: 'no-store' as const, headers: { Authorization: `Bearer ${token}` }, signal })
function invalid(): never { throw new ApiError(null, 'INVALID_PROGRAM_RESPONSE', 502, null) }
async function read<T>(path: string, token: string, signal?: AbortSignal): Promise<T> {
  const response = await apiRequest<T>(path, auth(token, signal))
  if (!response?.success || response.data == null) invalid()
  return response.data
}
function subscription<T extends { subscription_id: number }>(data: T, id: number): T {
  if (data.subscription_id !== id) invalid()
  return data
}
export const dynamicProgramService = {
  async overview(token: string, id: number, signal?: AbortSignal) {
    const data = subscription(await read<ProgramOverview>(coachPath(id), token, signal), id)
    if (!Array.isArray(data.allowed_kinds) || !Array.isArray(data.delivery?.services) || !Number.isSafeInteger(data.delivery.program_revision) || !data.draft || !data.assessment) invalid()
    return data
  },
  async draft(token: string, id: number, signal?: AbortSignal) {
    const data = subscription(await read<DraftView>(coachPath(id) + '/draft', token, signal), id)
    if (!Number.isSafeInteger(data.draft_version) || data.draft_version < 0 || !Array.isArray(data.allowed_kinds) || (data.draft_version === 0 && data.content != null)) invalid()
    return data
  },
  async save(token: string, id: number, body: SaveDraftRequest) {
    if (new TextEncoder().encode(JSON.stringify(body)).length > 262144) throw new ApiError(null, 'PROGRAM_TOO_LARGE', 413, null)
    const result = await apiRequest<DraftSaved>(coachPath(id) + '/draft', { ...auth(token), method: 'PUT', body })
    if (!result?.success || !result.data?.content || result.data.draft_version !== body.draft_version + 1 || !result.data.summary) invalid()
    return subscription(result.data, id)
  },
  async publish(token: string, id: number, expected_revision: number, draft_version: number) {
    const result = await apiRequest<PublishResult>(coachPath(id) + '/publish', { ...auth(token), method: 'POST', body: { expected_revision, draft_version } })
    if (!result?.success || result.data?.source !== 'DYNAMIC' || result.data.program_revision !== expected_revision + 1 || !result.data.kinds?.length) invalid()
    return subscription(result.data, id)
  },
  async revisions(token: string, id: number, signal?: AbortSignal) {
    const data = subscription(await read<RevisionList>(coachPath(id) + '/revisions', token, signal), id)
    if (!Array.isArray(data.items)) invalid()
    return data
  },
  async revision(token: string, id: number, revision: number, signal?: AbortSignal) {
    const data = await read<RevisionDetail>(coachPath(id) + '/revisions/' + revision, token, signal)
    if (data.revision !== revision || (data.source === 'DYNAMIC' && data.content?.schema !== 1) || (data.source === 'FILE' && !Array.isArray(data.files))) invalid()
    return data
  },
  async athlete(token: string, id: number, signal?: AbortSignal) {
    const data = subscription(await read<AthleteProgram>(`/api/v1/users/me/subscriptions/${encodeURIComponent(id)}/program`, token, signal), id)
    if (!Array.isArray(data.deliveries) || !data.deliveries.length || new Set(data.deliveries.map(d => d.service)).size !== data.deliveries.length ||
        data.deliveries.some(d => d.source !== 'FILE' && (d.source !== 'DYNAMIC' || !d.content))) invalid()
    return data
  },
  async catalog(token: string, kind: CatalogKind, page: number, filters: { q: string; category: string; equipment_level?: string }, signal?: AbortSignal) {
    const query = new URLSearchParams({ page: String(page), size: '20' })
    if (filters.q.trim()) query.set('q', filters.q.trim())
    if (filters.category) query.set('category', filters.category)
    if (kind === 'exercises' && filters.equipment_level) query.set('equipment_level', filters.equipment_level)
    const data = await read<CatalogPage>(`/api/v1/program-catalog/${kind}?${query}`, token, signal)
    if (!Array.isArray(data.content) || !Number.isSafeInteger(data.totalElements) || data.totalElements < 0 || data.page !== page || data.size <= 0) invalid()
    return { ...data, totalPages: Math.ceil(data.totalElements / data.size) }
  },
}
