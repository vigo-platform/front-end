import { ApiError, apiRequest } from '../../shared/api/client'
import { sameProgramKinds, supplementUnits } from './model'
import { catalogItem, distinctKinds, draftDocument, draftSummary, integer, latestDeliveryMatches, revisionItem, serviceDeliveries, snapshot, sourceCheck } from './response-validation'
import type { AthleteProgram, CatalogKind, CatalogPage, DraftSaved, DraftView, ProgramOverview, ProgramKind, PublishResult, RevisionDetail, RevisionList, SaveDraftRequest } from './types'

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
    if (!distinctKinds(data.allowed_kinds) || !data.delivery || !integer(data.delivery.program_revision) ||
        !serviceDeliveries(data.delivery.services, data.delivery.program_revision, false) ||
        (data.delivery.program_revision > 0 ? !sourceCheck(data.delivery.source) : data.delivery.source != null) ||
        !data.draft || !integer(data.draft.draft_version) || typeof data.draft.has_unpublished_changes !== 'boolean' ||
        (data.draft.unpublished_kinds !== undefined && (!distinctKinds(data.draft.unpublished_kinds) || data.draft.unpublished_kinds.some(kind => !data.allowed_kinds.includes(kind)) || data.draft.has_unpublished_changes !== (data.draft.unpublished_kinds.length > 0))) ||
        !data.assessment || typeof data.assessment.available !== 'boolean' || (data.assessment.available ? !integer(data.assessment.revision, 1) : data.assessment.revision != null)) invalid()
    return data
  },
  async draft(token: string, id: number, signal?: AbortSignal) {
    const data = subscription(await read<DraftView>(coachPath(id) + '/draft', token, signal), id)
    if (!integer(data.draft_version) || !distinctKinds(data.allowed_kinds) || (data.assessment_revision != null && !integer(data.assessment_revision, 1)) ||
        (data.draft_version === 0 ? data.content != null || data.assessment_revision != null : !draftDocument(data.content))) invalid()
    return { ...data, assessment_revision: data.assessment_revision ?? null }
  },
  async save(token: string, id: number, body: SaveDraftRequest) {
    if (new TextEncoder().encode(JSON.stringify(body)).length > 262144) throw new ApiError(null, 'PROGRAM_TOO_LARGE', 413, null)
    const result = await apiRequest<DraftSaved>(coachPath(id) + '/draft', { ...auth(token), method: 'PUT', body })
    if (!result?.success || !result.data || !draftDocument(result.data.content) || result.data.draft_version !== body.draft_version + 1 || !distinctKinds(result.data.allowed_kinds) || !draftSummary(result.data.summary) ||
        (result.data.assessment_revision ?? null) !== (body.assessment_revision ?? null)) invalid()
    return { ...subscription(result.data, id), assessment_revision: result.data.assessment_revision ?? null }
  },
  async publish(token: string, id: number, expected_revision: number, draft_version: number, expected: { kinds: ProgramKind[]; assessment_revision: number | null }) {
    const result = await apiRequest<PublishResult>(coachPath(id) + '/publish', { ...auth(token), method: 'POST', body: { expected_revision, draft_version, kinds: expected.kinds } })
    if (!result?.success || result.data?.source !== 'DYNAMIC' || result.data.program_revision !== expected_revision + 1 || !distinctKinds(result.data.kinds) || !result.data.kinds.length ||
        !sameProgramKinds(result.data.kinds, expected.kinds) || (result.data.assessment_revision ?? null) !== expected.assessment_revision) invalid()
    return subscription(result.data, id)
  },
  async revisions(token: string, id: number, signal?: AbortSignal) {
    const data = subscription(await read<RevisionList>(coachPath(id) + '/revisions', token, signal), id)
    if (!integer(data.current_revision) || !Array.isArray(data.items) || !data.items.every(item => revisionItem(item) && item.revision <= data.current_revision) || new Set(data.items.map(item => item.revision)).size !== data.items.length) invalid()
    return data
  },
  async revision(token: string, id: number, revision: number, signal?: AbortSignal) {
    const data = await read<RevisionDetail>(coachPath(id) + '/revisions/' + revision, token, signal)
    if (!revisionItem(data) || data.revision !== revision || (data.source === 'DYNAMIC' ? !snapshot(data.content, data.kinds) : data.content != null)) invalid()
    return data
  },
  async athlete(token: string, id: number, signal?: AbortSignal) {
    const data = subscription(await read<AthleteProgram>(`/api/v1/users/me/subscriptions/${encodeURIComponent(id)}/program`, token, signal), id)
    if (!integer(data.program_revision, 1) || !sourceCheck(data.source) || !serviceDeliveries(data.deliveries, data.program_revision, true) ||
        !latestDeliveryMatches(data.deliveries, data.program_revision, data.source, data.kinds) || (data.source === 'DYNAMIC' ? !snapshot(data.content, data.kinds) :
          data.content != null || !Array.isArray(data.kinds) || data.kinds.length !== 0)) invalid()
    return data
  },
  async catalog(token: string, kind: CatalogKind, page: number, filters: { q: string; category: string; equipment_level?: string }, signal?: AbortSignal) {
    const query = new URLSearchParams({ page: String(page), size: '20' })
    if (filters.q.trim()) query.set('q', filters.q.trim())
    if (filters.category) query.set('category', filters.category)
    if (kind === 'exercises' && filters.equipment_level) query.set('equipment_level', filters.equipment_level)
    const data = await read<CatalogPage>(`/api/v1/program-catalog/${kind}?${query}`, token, signal)
    if (!Array.isArray(data.content) || !data.content.every(item => catalogItem(item) && (kind !== 'supplements' || item.default_unit == null || supplementUnits.includes(item.default_unit))) || new Set(data.content.map(item => item.id)).size !== data.content.length || !integer(data.totalElements) || !integer(data.page) || !integer(data.size, 1) ||
        data.content.length > data.size || (data.page !== page && data.page !== Math.max(0, Math.ceil(data.totalElements / data.size) - 1))) invalid()
    return { ...data, totalPages: Math.ceil(data.totalElements / data.size) }
  },
}
