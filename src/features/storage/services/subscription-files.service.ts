import { ApiError, apiRequest } from '../../../shared/api/client'

export const MAX_PROGRAM_BYTES = 20 * 1024 * 1024

export interface ProgramAssignment {
  subscription_id: number
  file_id: string
  delivery_status: 'DELIVERED'
  program_revision: number
  program_assigned_at: string
}

export interface PrivateDownload {
  url: string
  expires_at: string
}

const auth = (token: string) => ({
  headers: { Authorization: `Bearer ${token}` },
  cache: 'no-store' as const,
})
const id = (value: string | number) => encodeURIComponent(String(value))

function invalidResponse(): never {
  throw new ApiError(null, 'INVALID_FILE_RESPONSE', 502, null)
}

function validateLink<T extends PrivateDownload>(link: T): T {
  if (!link || typeof link.url !== 'string' || typeof link.expires_at !== 'string' ||
      !(Date.parse(link.expires_at) > Date.now())) invalidResponse()
  let parsed: URL
  try { parsed = new URL(link.url) } catch { return invalidResponse() }
  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) invalidResponse()
  return link
}

export const subscriptionFilesService = {
  async uploadProgram(token: string, subscriptionId: number, file: File) {
    if (!file.size || file.size > MAX_PROGRAM_BYTES) throw new ApiError(null, 'INVALID_PROGRAM_SIZE', 400, null)
    const body = new FormData()
    body.append('file', file)
    const response = await apiRequest<{ file_id: string }>(
      `/api/v1/coaches/me/subscriptions/${id(subscriptionId)}/program-files`,
      { ...auth(token), method: 'POST', body },
    )
    if (!response?.success || !response.data?.file_id) invalidResponse()
    return response.data
  },

  async assignProgram(token: string, subscriptionId: number, fileId: string, expectedRevision: number) {
    const response = await apiRequest<ProgramAssignment>(
      `/api/v1/coaches/me/subscriptions/${id(subscriptionId)}/program`,
      { ...auth(token), method: 'PUT', body: { file_id: fileId, expected_revision: expectedRevision } },
    )
    const data = response?.data
    if (!response?.success || !data || data.subscription_id !== subscriptionId || data.file_id !== fileId ||
        data.delivery_status !== 'DELIVERED' || !Number.isSafeInteger(data.program_revision) ||
        data.program_revision < 1 || !Number.isFinite(Date.parse(data.program_assigned_at))) invalidResponse()
    return data
  },

  async getProgramDownload(token: string, subscriptionId: number) {
    const response = await apiRequest<PrivateDownload & { subscription_id: number; program_revision: number }>(
      `/api/v1/users/me/subscriptions/${id(subscriptionId)}/program/download-url`, auth(token),
    )
    if (!response?.success || response.data?.subscription_id !== subscriptionId ||
        !Number.isSafeInteger(response.data.program_revision) || response.data.program_revision < 1) invalidResponse()
    return validateLink(response.data)
  },

  async getPlanDownload(token: string, planId: number) {
    const response = await apiRequest<PrivateDownload & { plan_id: number }>(
      `/api/v1/plans/${id(planId)}/file/download-url`, auth(token),
    )
    if (!response?.success || response.data?.plan_id !== planId) invalidResponse()
    return validateLink(response.data)
  },

  async attachPlanFile(token: string, planId: number, fileId: string) {
    const response = await apiRequest<{ plan_id: number; file_id: string }>(
      `/api/v1/plans/${id(planId)}/file`, { ...auth(token), method: 'PUT', body: { file_id: fileId } },
    )
    if (!response?.success || response.data?.plan_id !== planId || response.data.file_id !== fileId) invalidResponse()
    return response.data
  },
  async getCertificateDownload(token: string, fileId: string) {
    const response = await apiRequest<PrivateDownload & { file_id: string }>(
      `/api/v1/coaches/me/certificates/${id(fileId)}/download-url`, auth(token),
    )
    if (!response?.success || response.data?.file_id !== fileId) invalidResponse()
    return validateLink(response.data)
  },
}
