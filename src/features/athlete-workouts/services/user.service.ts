import { apiRequest } from '../../../shared/api/client'
import type { UpdateProfileRequest, UserProfile } from '../types/user.types'
import { readProfileAuthority, successfulProfileData } from '../types/profile-authority'

export function normalizeUserProfile(data: unknown): UserProfile {
  const { raw, userId, role, status } = readProfileAuthority(data)
  const value = (snake: string, camel: string) => raw[snake] ?? raw[camel]

  return {
    user_id: userId,
    email: String(raw.email ?? ''),
    display_name: value('display_name', 'displayName') == null
      ? undefined
      : String(value('display_name', 'displayName')),
    phone: (raw.phone ?? null) as string | null,
    avatar_url: (value('avatar_url', 'avatarUrl') ?? null) as string | null,
    birth_date: (value('birth_date', 'birthDate') ?? null) as string | null,
    gender: raw.gender as UserProfile['gender'],
    role,
    status,
    created_at: String(value('created_at', 'createdAt') ?? ''),
    updated_at: value('updated_at', 'updatedAt') == null
      ? undefined
      : String(value('updated_at', 'updatedAt')),
  }
}

function toApiProfile(data: UpdateProfileRequest) {
  return {
    displayName: data.display_name,
    ...(data.avatar_url !== undefined ? { avatarUrl: data.avatar_url } : {}),
    ...(data.birth_date !== undefined ? { birthDate: data.birth_date } : {}),
    ...(data.gender !== undefined ? { gender: data.gender } : {}),
  }
}

export const userService = {
  async getMe(accessToken: string, signal?: AbortSignal): Promise<UserProfile> {
    const response = await apiRequest<unknown>('/api/v1/users/me', {
      method: 'GET',
      observeAuthorization: false,
      signal,
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    return normalizeUserProfile(successfulProfileData(response))
  },

  async updateMe(accessToken: string, data: UpdateProfileRequest): Promise<UserProfile> {
    const response = await apiRequest<unknown>('/api/v1/users/me', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: toApiProfile(data),
    })
    return normalizeUserProfile(successfulProfileData(response))
  },
}
