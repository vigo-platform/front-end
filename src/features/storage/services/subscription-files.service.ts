import { ApiError, apiRequest } from '../../../shared/api/client'
import type { Transfer } from '../../../shared/api/upload'

export const MAX_PROGRAM_BYTES = 20 * 1024 * 1024

export interface ServiceFile { service: string; file_id: string }
export interface CatalogFile extends ServiceFile {
  file_status: 'DRAFT' | 'CURRENT' | 'SUPERSEDED' | 'DELETING'
  original_filename: string | null
  size_bytes: number | null
  program_revision: number | null
  uploaded_at: string | null
}

export interface ProgramAssignment {
  files: ServiceFile[]
  subscription_id: number
  file_id: string | null
  delivery_status: 'DELIVERED' | 'WAITING_FOR_PROGRAM'
  program_revision: number
  program_assigned_at: string | null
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
  async uploadProgram(token: string, subscriptionId: number, file: File, service?: string, onUploadProgress?: (transfer: Transfer) => void) {
    if (!file.size || file.size > MAX_PROGRAM_BYTES) throw new ApiError(null, 'INVALID_PROGRAM_SIZE', 400, null)
    const body = new FormData()
    body.append('file', file)
    const response = await apiRequest<{ file_id: string; service?: string }>(
      `/api/v1/coaches/me/subscriptions/${id(subscriptionId)}/program-files`,
      { ...auth(token), headers: { ...auth(token).headers, ...(service && { 'X-Program-Service': service }) }, method: 'POST', body, ...(onUploadProgress && { onUploadProgress }) },
    )
    if (!response?.success || !response.data?.file_id || (service && response.data.service !== service)) invalidResponse()
    return response.data
  },

  async assignProgram(token: string, subscriptionId: number, files: ServiceFile[], expectedRevision: number) {
    if (!files.length || new Set(files.map(f => f.service)).size !== files.length ||
        new Set(files.map(f => f.file_id)).size !== files.length) invalidResponse()
    const response = await apiRequest<ProgramAssignment>(
      `/api/v1/coaches/me/subscriptions/${id(subscriptionId)}/program`,
      { ...auth(token), method: 'PUT', body: { files, expected_revision: expectedRevision } },
    )
    const data = response?.data
    const current = data?.files
    if (!response?.success || !data || data.subscription_id !== subscriptionId || !Array.isArray(current) ||
        new Set(current.map(f => f.service)).size !== current.length ||
        new Set(current.map(f => f.file_id)).size !== current.length ||
        files.some(f => !current.some(r => r.service === f.service && r.file_id === f.file_id)) ||
        !['DELIVERED', 'WAITING_FOR_PROGRAM'].includes(data.delivery_status) ||
        !Number.isSafeInteger(data.program_revision) || data.program_revision < 1 ||
        (data.delivery_status === 'DELIVERED'
          ? !Number.isFinite(Date.parse(data.program_assigned_at ?? ''))
          : data.program_assigned_at != null && !Number.isFinite(Date.parse(data.program_assigned_at)))) invalidResponse()
    return data
  },

  async getProgramDownload(token: string, subscriptionId: number, service?: string) {
    const response = await apiRequest<PrivateDownload & { subscription_id: number; program_revision: number; service?: string }>(
      `/api/v1/users/me/subscriptions/${id(subscriptionId)}/program/download-url${service ? '?service=' + id(service) : ''}`, auth(token),
    )
    if (!response?.success || response.data?.subscription_id !== subscriptionId ||
        (service && response.data.service !== service) || !Number.isSafeInteger(response.data.program_revision) || response.data.program_revision < 1) invalidResponse()
    return validateLink(response.data)
  },

  async uploadPlan(token: string, planId: number, file: File) {
    if (!file.size || file.size > MAX_PROGRAM_BYTES) throw new ApiError(null, 'INVALID_PROGRAM_SIZE', 400, null)
    const body = new FormData()
    body.append('file', file)
    const response = await apiRequest<{ plan_id: number; file_id: string }>(
      `/api/v1/coaches/plans/${id(planId)}/file`, { ...auth(token), method: 'POST', body },
    )
    if (!response?.success || response.data?.plan_id !== planId || !response.data.file_id) invalidResponse()
    return response.data
  },

  async detachPlan(token: string, planId: number, fileId: string) {
    await apiRequest(`/api/v1/coaches/plans/${id(planId)}/file?file_id=${id(fileId)}`, { ...auth(token), method: 'DELETE' })
  },

  async catalog(token: string, subscriptionId: number) {
    const files: CatalogFile[] = []
    for (let page = 0; ; page++) {
      const result = await apiRequest<{content: CatalogFile[]; totalPages: number}>(
        `/api/v1/coaches/me/subscriptions/${id(subscriptionId)}/program-files?page=${page}&size=100`, auth(token))
      if (!result?.success || !Array.isArray(result.data?.content) || !Number.isSafeInteger(result.data.totalPages)) invalidResponse()
      files.push(...result.data.content)
      if (page + 1 >= result.data.totalPages) return files
    }
  },

  async preview(token: string, subscriptionId: number, fileId: string) {
    const result = await apiRequest<PrivateDownload & { file_id: string }>(
      `/api/v1/coaches/me/subscriptions/${id(subscriptionId)}/program-files/${id(fileId)}/download-url`, auth(token))
    if (!result?.success || result.data?.file_id !== fileId) invalidResponse()
    return validateLink(result.data)
  },

  async discard(token: string, subscriptionId: number, fileId: string) {
    await apiRequest(`/api/v1/coaches/me/subscriptions/${id(subscriptionId)}/program-files/${id(fileId)}`, { ...auth(token), method: 'DELETE' })
  },

  async getPlanDownload(token: string, planId: number) {
    const response = await apiRequest<PrivateDownload & { plan_id: number }>(
      `/api/v1/coaches/plans/${id(planId)}/file/download-url`, auth(token),
    )
    if (!response?.success || response.data?.plan_id !== planId) invalidResponse()
    return validateLink(response.data)
  },

  async attachPlanFile(token: string, planId: number, fileId: string) {
    const response = await apiRequest<{ plan_id: number; file_id: string }>(
      `/api/v1/coaches/plans/${id(planId)}/file`, { ...auth(token), method: 'PUT', body: { file_id: fileId } },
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
