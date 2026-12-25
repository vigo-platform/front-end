import { ApiError, apiRequest } from '../../../shared/api/client'
import type {
  AthleteProgram,
  CatalogQuery,
  ExerciseCatalogItem,
  FoodCatalogItem,
  ProgramCatalogPage,
  ProgramDraftSaveRequest,
  ProgramDraftSaved,
  ProgramDraftView,
  ProgramOverview,
  ProgramPublishRequest,
  ProgramPublishResult,
  ProgramRevisionDetail,
  ProgramRevisionList,
  SupplementCatalogItem,
} from '../types/program.types'

const id = (value: string | number) => encodeURIComponent(String(value))
const auth = (token: string) => ({
  headers: { Authorization: `Bearer ${token}` },
  cache: 'no-store' as const,
})

function invalidResponse(): never {
  throw new ApiError(null, 'INVALID_PROGRAM_RESPONSE', 502, null)
}

const coachProgram = (subscriptionId: number) => `/api/v1/coaches/me/subscriptions/${id(subscriptionId)}/program`
const athleteProgram = (subscriptionId: number) => `/api/v1/users/me/subscriptions/${id(subscriptionId)}/program`

function queryString(query: Record<string, string | number | undefined>) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === '') continue
    params.set(key, String(value))
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

async function page<T>(token: string, path: string, query: CatalogQuery): Promise<ProgramCatalogPage<T>> {
  const response = await apiRequest<ProgramCatalogPage<T>>(
    `/api/v1/program-catalog/${path}${queryString({ q: query.q?.trim() || undefined, category: query.category, equipment_level: query.equipment_level, page: query.page ?? 0, size: query.size ?? 20 })}`,
    auth(token),
  )
  const data = response?.data
  if (!response?.success || !data || !Array.isArray(data.content) || !Number.isSafeInteger(data.totalElements) || !Number.isSafeInteger(data.page))
    invalidResponse()
  return data
}

/** REST client of the Dynamic Program Builder (requires app.dynamic-program.enabled=true on the server). */
export const programService = {
  async overview(token: string, subscriptionId: number): Promise<ProgramOverview> {
    const response = await apiRequest<ProgramOverview>(coachProgram(subscriptionId), auth(token))
    const data = response?.data
    if (!response?.success || !data || data.subscription_id !== subscriptionId || !Array.isArray(data.allowed_kinds)) invalidResponse()
    return data
  },

  async draft(token: string, subscriptionId: number): Promise<ProgramDraftView> {
    const response = await apiRequest<ProgramDraftView>(`${coachProgram(subscriptionId)}/draft`, auth(token))
    const data = response?.data
    if (!response?.success || !data || data.subscription_id !== subscriptionId || !Number.isSafeInteger(data.draft_version)) invalidResponse()
    return data
  },

  async saveDraft(token: string, subscriptionId: number, body: ProgramDraftSaveRequest): Promise<ProgramDraftSaved> {
    const response = await apiRequest<ProgramDraftSaved>(`${coachProgram(subscriptionId)}/draft`, {
      ...auth(token), method: 'PUT', body,
    })
    const data = response?.data
    if (!response?.success || !data || data.subscription_id !== subscriptionId || !Number.isSafeInteger(data.draft_version) || !data.content)
      invalidResponse()
    return data
  },

  async publish(token: string, subscriptionId: number, body: ProgramPublishRequest): Promise<ProgramPublishResult> {
    const response = await apiRequest<ProgramPublishResult>(`${coachProgram(subscriptionId)}/publish`, {
      ...auth(token), method: 'POST', body,
    })
    const data = response?.data
    if (!response?.success || !data || data.subscription_id !== subscriptionId || data.source !== 'DYNAMIC' || !Number.isSafeInteger(data.program_revision))
      invalidResponse()
    return data
  },

  async revisions(token: string, subscriptionId: number): Promise<ProgramRevisionList> {
    const response = await apiRequest<ProgramRevisionList>(`${coachProgram(subscriptionId)}/revisions`, auth(token))
    const data = response?.data
    if (!response?.success || !data || data.subscription_id !== subscriptionId || !Array.isArray(data.items)) invalidResponse()
    return data
  },

  async revision(token: string, subscriptionId: number, revision: number): Promise<ProgramRevisionDetail> {
    const response = await apiRequest<ProgramRevisionDetail>(`${coachProgram(subscriptionId)}/revisions/${id(revision)}`, auth(token))
    const data = response?.data
    if (!response?.success || !data || data.revision !== revision || !Array.isArray(data.kinds)) invalidResponse()
    return data
  },

  async athleteProgram(token: string, subscriptionId: number): Promise<AthleteProgram> {
    const response = await apiRequest<AthleteProgram>(athleteProgram(subscriptionId), auth(token))
    const data = response?.data
    if (!response?.success || !data || data.subscription_id !== subscriptionId || !Array.isArray(data.deliveries)) invalidResponse()
    return data
  },

  exercises(token: string, query: CatalogQuery = {}) {
    return page<ExerciseCatalogItem>(token, 'exercises', query)
  },

  foods(token: string, query: CatalogQuery = {}) {
    return page<FoodCatalogItem>(token, 'foods', query)
  },

  supplements(token: string, query: CatalogQuery = {}) {
    return page<SupplementCatalogItem>(token, 'supplements', query)
  },
}
