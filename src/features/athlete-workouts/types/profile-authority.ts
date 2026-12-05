import type { UserRole, UserStatus } from './user.types'

type RawProfile = Record<string, unknown>

function object(value: unknown): RawProfile {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Invalid profile response')
  }
  return value as RawProfile
}

/** Check the successful envelope before interpreting any identity data. */
export function successfulProfileData(value: unknown): unknown {
  const envelope = object(value)
  if (envelope.success !== true || !Object.hasOwn(envelope, 'data')) {
    throw new Error('Invalid profile response')
  }
  return envelope.data
}

/**
 * Validate the authority fields common to the current User DTO and the older
 * published UserProfile schema. This is a compatibility guard, not a decision
 * to retain the legacy UUID wire contract. Refuse ambiguous or lossy identity.
 * The verified server remains the authorization boundary.
 */
export function readProfileAuthority(value: unknown): {
  raw: RawProfile
  userId: string
  role: UserRole
  status: UserStatus
} {
  const raw = object(value)
  const role = raw.role
  const status = raw.status
  if (role !== 'ATHLETE' && role !== 'COACH' && role !== 'ADMIN') {
    throw new Error('Invalid profile role')
  }
  if (status !== 'ACTIVE' && status !== 'SUSPENDED') {
    throw new Error('Invalid profile status')
  }
  const hasCurrent = Object.hasOwn(raw, 'userId')
  const hasLegacy = Object.hasOwn(raw, 'user_id')
  if (hasCurrent === hasLegacy) throw new Error('Invalid profile identity')
  let userId: string
  if (hasCurrent) {
    const id = raw.userId
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) {
      throw new Error('Invalid profile identity')
    }
    userId = String(id)
  } else {
    const id = raw.user_id
    if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new Error('Invalid profile identity')
    }
    userId = id
  }
  return { raw, userId, role, status }
}
