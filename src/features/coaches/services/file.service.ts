import { apiDownload, apiRequest } from '../../../shared/api/client'

export interface CoachFile {
  file_id: string
  coach_id: number
  athlete_id: string | null
  category: string
  title: string
  description: string | null
  latest_version: number
  content_type: string
  size_bytes: number
  created_at: string
  updated_at: string
}

export interface CoachFilePage {
  page: number
  size: number
  total_elements: number
  total_pages: number
  content: CoachFile[]
}

const auth = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } })

export const coachFileService = {
  async list(token: string, page = 0, size = 20) {
    const query = new URLSearchParams({ page: String(page), size: String(size) })
    return (await apiRequest<CoachFilePage>(`/api/v1/files?${query}`, auth(token))).data
  },

  async upload(token: string, file: File, data: { title: string; description?: string; category: 'WORKOUT' | 'DIET' | 'SUPPLEMENT' | 'OTHER'; athleteId: string }) {
    const body = new FormData()
    body.append('file', file)
    body.append('title', data.title)
    body.append('category', data.category)
    if (data.description) body.append('description', data.description)
    body.append('athlete_id', data.athleteId)
    return (await apiRequest<CoachFile>('/api/v1/files', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body,
    })).data
  },


  async uploadSubscriptionProgram(token: string, subscriptionId: string | number, file: File) {
    const body = new FormData()
    body.append('file', file)
    return (await apiRequest<{ file_id: string }>(
      `/api/v1/coaches/me/subscriptions/${encodeURIComponent(String(subscriptionId))}/program-files`,
      { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body },
    )).data
  },

  async update(token: string, id: string, data: { title?: string; description?: string; category?: string }) {
    return (await apiRequest<CoachFile>(`/api/v1/files/${encodeURIComponent(id)}`, {
      ...auth(token), method: 'PATCH', body: data,
    })).data
  },

  async remove(token: string, id: string) {
    return (await apiRequest<null>(`/api/v1/files/${encodeURIComponent(id)}`, {
      ...auth(token), method: 'DELETE',
    })).data
  },

  async download(token: string, id: string) {
    return apiDownload(`/api/v1/files/${encodeURIComponent(id)}/download`, auth(token))
  },
}
