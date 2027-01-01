import { ApiError, apiRequest } from '../../../shared/api/client'
import type { UpdateProfileRequest, UserProfile, UserRole, UserStatus } from '../types/user.types'

type RawUserProfile = Record<string, unknown>

export function normalizeUserProfile(data: unknown): UserProfile {
  const raw = (data && typeof data === 'object' ? data : {}) as RawUserProfile
  const value = (snake: string, camel: string) => raw[snake] ?? raw[camel]
  const twoFactorEnabled = value('two_factor_enabled', 'twoFactorEnabled')

  return {
    user_id: String(value('user_id', 'userId') ?? ''),
    email: String(raw.email ?? ''),
    display_name: value('display_name', 'displayName') == null
      ? undefined
      : String(value('display_name', 'displayName')),
    phone: (raw.phone ?? null) as string | null,
    avatar_url: (value('avatar_url', 'avatarUrl') ?? null) as string | null,
    birth_date: (value('birth_date', 'birthDate') ?? null) as string | null,
    gender: raw.gender as UserProfile['gender'],
    role: (raw.role ?? 'ATHLETE') as UserRole,
    status: (raw.status ?? 'ACTIVE') as UserStatus,
    twoFactorEnabled: typeof twoFactorEnabled === 'boolean' ? twoFactorEnabled : undefined,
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

export function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' && /^https:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?(\/\S*)?$/.test(value.trim()) && value.trim().length <= 500 && !!url.hostname
  } catch {
    return false
  }
}

export const userService = {
  async getMe(accessToken: string, signal?: AbortSignal): Promise<UserProfile> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        const response = await apiRequest<unknown>('/api/v1/users/me', {
          method: 'GET',
          cache: 'no-store',
          ...(signal ? { signal } : {}),
          headers: { Authorization: `Bearer ${accessToken}` },
        })
        if (response?.success !== true || !response.data) throw new ApiError(null, response?.code ?? 'INVALID_PROFILE_RESPONSE', 200, null)
        const profile = normalizeUserProfile(response.data)
        if (!profile.user_id) throw new ApiError(null, 'INVALID_PROFILE_RESPONSE', 200, null)
        return profile
      } catch (error) {
        // User profiles are provisioned asynchronously after UserRegistered.
        if (signal?.aborted || !(error instanceof ApiError) || error.code !== 'PROFILE_NOT_READY' || attempt >= 2) throw error
        await new Promise(resolve => setTimeout(resolve, 2000))
        signal?.throwIfAborted()
      }
    }
  },

  async setTwoFactorEnabled(accessToken: string, enabled: boolean): Promise<boolean> {
    const response = await apiRequest<{ twoFactorEnabled: boolean }>(
      `/api/v1/users/me/2fa/${enabled ? 'enable' : 'disable'}`,
      { method: 'PUT', headers: { Authorization: `Bearer ${accessToken}` } },
    )
    if (response?.success !== true || typeof response.data?.twoFactorEnabled !== 'boolean') {
      throw new ApiError(null, 'INVALID_2FA_RESPONSE', 200, null)
    }
    return response.data.twoFactorEnabled
  },

  async updateMe(accessToken: string, data: UpdateProfileRequest): Promise<UserProfile> {
    const response = await apiRequest<unknown>('/api/v1/users/me', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: toApiProfile(data),
    })
    return normalizeUserProfile(response.data)
  },
}
