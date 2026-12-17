export const athleteStatuses = ['CONNECTED', 'INVITED', 'MANUAL', 'INVITATION_EXPIRED', 'INVITATION_REVOKED'] as const
export const invitationStatuses = ['PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED'] as const

export type AthleteStatus = typeof athleteStatuses[number]
export type InvitationStatus = typeof invitationStatuses[number]
export type AthleteSource = 'COACH_ADDED' | 'PURCHASE'

export interface AthleteProfile {
  firstName: string
  lastName: string
  email: string | null
  phoneNumber: string | null
}

export interface Athlete extends AthleteProfile {
  id: number
  userId: number | null
  archived: boolean
  source: AthleteSource
  status: AthleteStatus
  createdAt: string
  description: string | null
}

export interface Invitation extends AthleteProfile {
  id: number
  athleteId: number
  status: InvitationStatus
  createdAt: string
  expiresAt: string
  code?: string
}

export interface Page<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface AthleteQuery {
  q?: string
  page?: number
  size?: number
  sort?: string
  status?: AthleteStatus | InvitationStatus
  source?: AthleteSource
  archived?: boolean
  athleteId?: number
}

export interface AthleteLookup {
  status: 'FOUND' | 'NOT_FOUND' | 'NOT_ELIGIBLE' | 'ALREADY_ADDED' | 'ARCHIVED'
  canBeAdded: boolean
  user: (AthleteProfile & { id: number }) | null
  athleteId: number | null
}

export interface CreateAthlete {
  firstName?: string
  lastName?: string
  email?: string
  phoneNumber?: string
  sendInvitation: boolean
  description?: string | null
}

export type UpdateAthlete = Partial<Pick<AthleteProfile, 'firstName' | 'email' | 'phoneNumber'>> & {
  description?: string | null
}

export interface AcceptanceSession {
  sessionId: string
  maskedEmail: string
  otpExpiresAt: string
}

export interface VerifiedAcceptance {
  status: 'OTP_VERIFIED'
  nextStep: 'SET_PASSWORD' | 'ENTER_PASSWORD'
  registrationToken: string
  expiresIn: number
  invitationStatus: 'PENDING'
}

export interface CompletedAcceptance {
  athleteId: number
  userId: number
  status: 'CONNECTED'
  invitationStatus: 'ACCEPTED'
}

type RequestOptions = {
  method?: string
  headers?: Record<string, string>
  body?: unknown
  signal?: AbortSignal
}
export type ApiRequest = <T>(path: string, options?: RequestOptions) => Promise<{ data: T }>

function queryString(params: AthleteQuery = {}) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  const value = search.toString()
  return value ? `?${value}` : ''
}

export function createAthleteApi(request: ApiRequest, accessToken?: string) {
  const athletesPath = '/api/v1/coaches/me/athletes'
  const invitationsPath = '/api/v1/coaches/me/athlete-invitations'
  const sessionsPath = '/api/v1/users/athlete-invitations/acceptance-sessions'

  async function call<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
    const isCoachRequest = path.startsWith('/api/v1/coaches/')
    if (isCoachRequest && !accessToken) {
      throw Object.assign(new Error('A coach access token is required.'), { status: 401, code: 'UNAUTHORIZED' })
    }
    const response = await request<T>(path, {
      method,
      ...(body === undefined ? {} : { body }),
      ...(signal ? { signal } : {}),
      ...(isCoachRequest ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}),
    })
    return response?.data as T
  }

  return {
    lookup: (email: string) => call<AthleteLookup>(`${athletesPath}/lookup`, 'POST', { email }),
    create: (body: CreateAthlete) => call<{ athlete: Athlete; invitation: Invitation | null }>(athletesPath, 'POST', body),
    list: (params: AthleteQuery = {}, signal?: AbortSignal) => call<Page<Athlete>>(athletesPath + queryString(params), 'GET', undefined, signal),
    get: (id: number, signal?: AbortSignal) => call<Athlete>(`${athletesPath}/${id}`, 'GET', undefined, signal),
    update: (id: number, body: UpdateAthlete) => call<Athlete>(`${athletesPath}/${id}`, 'PATCH', body),
    archive: (id: number) => call<void>(`${athletesPath}/${id}`, 'DELETE'),
    restore: (id: number) => call<Athlete>(`${athletesPath}/${id}/restore`, 'POST'),
    createInvitation: (athleteId: number) => call<Invitation>(`${athletesPath}/${athleteId}/invitations`, 'POST'),
    athleteInvitations: (athleteId: number, params: AthleteQuery = {}, signal?: AbortSignal) =>
      call<Page<Invitation>>(`${athletesPath}/${athleteId}/invitations${queryString(params)}`, 'GET', undefined, signal),
    listInvitations: (params: AthleteQuery = {}, signal?: AbortSignal) =>
      call<Page<Invitation>>(invitationsPath + queryString(params), 'GET', undefined, signal),
    getInvitation: (id: number, signal?: AbortSignal) => call<Invitation>(`${invitationsPath}/${id}`, 'GET', undefined, signal),
    resendInvitation: (id: number) => call<Invitation>(`${invitationsPath}/${id}/resend`, 'POST'),
    revokeInvitation: (id: number) => call<void>(`${invitationsPath}/${id}/revoke`, 'POST'),
    startAcceptance: (code: string, email: string) => call<AcceptanceSession>(sessionsPath, 'POST', { code, email }),
    verifyOtp: (sessionId: string, otp: string) =>
      call<VerifiedAcceptance>(`${sessionsPath}/${encodeURIComponent(sessionId)}/verify-otp`, 'POST', { otp }),
    completeRegistration: (sessionId: string, registrationToken: string, password: string) =>
      call<CompletedAcceptance>(`${sessionsPath}/${encodeURIComponent(sessionId)}/complete-registration`, 'POST', { registrationToken, password }),
    resendOtp: (sessionId: string) =>
      call<Pick<AcceptanceSession, 'otpExpiresAt'>>(`${sessionsPath}/${encodeURIComponent(sessionId)}/resend-otp`, 'POST'),
    // Names retained for the feature UI and its existing components.
    athletes: (params: AthleteQuery = {}, signal?: AbortSignal) => call<Page<Athlete>>(athletesPath + queryString(params), 'GET', undefined, signal),
    athlete: (id: number, signal?: AbortSignal) => call<Athlete>(`${athletesPath}/${id}`, 'GET', undefined, signal),
    edit: (id: number, body: UpdateAthlete) => call<Athlete>(`${athletesPath}/${id}`, 'PATCH', body),
    invite: (id: number) => call<Invitation>(`${athletesPath}/${id}/invitations`, 'POST'),
    athleteInvitations: (id: number, params: AthleteQuery = {}, signal?: AbortSignal) => call<Page<Invitation>>(`${athletesPath}/${id}/invitations${queryString(params)}`, 'GET', undefined, signal),
    invitations: (params: AthleteQuery = {}, signal?: AbortSignal) => call<Page<Invitation>>(invitationsPath + queryString(params), 'GET', undefined, signal),
    invitation: (id: number, signal?: AbortSignal) => call<Invitation>(`${invitationsPath}/${id}`, 'GET', undefined, signal),
    resend: (id: number) => call<Invitation>(`${invitationsPath}/${id}/resend`, 'POST'),
    revoke: (id: number) => call<void>(`${invitationsPath}/${id}/revoke`, 'POST'),
    start: (code: string, email: string) => call<AcceptanceSession>(sessionsPath, 'POST', { code, email }),
    verify: (id: string, otp: string) => call<VerifiedAcceptance>(`${sessionsPath}/${encodeURIComponent(id)}/verify-otp`, 'POST', { otp }),
    complete: (id: string, registrationToken: string, password: string) => call<CompletedAcceptance>(`${sessionsPath}/${encodeURIComponent(id)}/complete-registration`, 'POST', { registrationToken, password }),

  }
}

export type Profile = AthleteProfile
export type Source = AthleteSource
export type Query = AthleteQuery
export type Lookup = AthleteLookup
export type Create = CreateAthlete
export type Update = UpdateAthlete
export type Session = AcceptanceSession
export type Verified = VerifiedAcceptance
export type Accepted = CompletedAcceptance

export type AthleteApi = ReturnType<typeof createAthleteApi>

export function athleteApiErrorKey(error: unknown) {
  const { status, code } = (error ?? {}) as { status?: number; code?: string }
  if (code === 'INVALID_OTP') return 'invalidOtp'
  if (code === 'INVALID_CREDENTIALS' || code === 'INVALID_PASSWORD') return 'invalidPassword'
  if (status === 409) return 'conflict'
  if (status === 429) return 'rateLimit'
  if (status === 404) return 'notFound'
  if (status === 401 || status === 403) return 'unauthorized'
  if (status === 400 || status === 422) return 'invalidRequest'
  return 'requestError'
}
