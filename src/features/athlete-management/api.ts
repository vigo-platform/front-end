export const athleteStatuses = ['CONNECTED', 'INVITED', 'MANUAL', 'INVITATION_EXPIRED', 'INVITATION_REVOKED'] as const
export const invitationStatuses = ['PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED'] as const
export type AthleteStatus = typeof athleteStatuses[number]
export type InvitationStatus = typeof invitationStatuses[number]
export type Source = 'COACH_ADDED' | 'PURCHASE'
export type Profile = { firstName: string; lastName: string; email: string | null; phoneNumber: string | null }
export type Athlete = Profile & { id: number; userId: number | null; archived: boolean; source: Source; status: AthleteStatus; createdAt: string; description: string | null }
export type Invitation = Profile & { id: number; athleteId: number; status: InvitationStatus; createdAt: string; expiresAt: string; code?: string }
export type Page<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number }
export type Query = { q?: string; page?: number; size?: number; sort?: string; status?: string; source?: string; archived?: boolean; athleteId?: number }
export type Lookup = { status: 'FOUND' | 'NOT_FOUND' | 'NOT_ELIGIBLE' | 'ALREADY_ADDED' | 'ARCHIVED'; canBeAdded: boolean; user: (Profile & { id: number }) | null; athleteId: number | null }
export type Create = Partial<Profile> & { sendInvitation: boolean; description?: string | null }
export type Update = Partial<Pick<Profile, 'firstName' | 'phoneNumber' | 'email'>> & { description?: string | null }
export type Session = { sessionId: string; maskedEmail: string; otpExpiresAt: string }
export type Verified = { status: 'OTP_VERIFIED'; nextStep: 'SET_PASSWORD' | 'ENTER_PASSWORD'; registrationToken: string; expiresIn: number; invitationStatus: 'PENDING' }
export type Accepted = { athleteId: number; userId: number; status: 'CONNECTED'; invitationStatus: 'ACCEPTED' }
export type Request = <T>(path: string, options?: { method?: string; headers?: Record<string, string>; body?: unknown; signal?: AbortSignal }) => Promise<T | { data: T } | null>

export function createAthleteApi(request: Request, accessToken?: string) {
  const athletes = '/api/v1/coaches/me/athletes'
  const invitations = '/api/v1/coaches/me/athlete-invitations'
  const sessions = '/api/v1/users/athlete-invitations/acceptance-sessions'
  function query(params: Query) {
    const search = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== '') search.set(key, String(value)) })
    return search.size ? `?${search}` : ''
  }
  async function call<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
    const coach = path.startsWith('/api/v1/coaches/')
    if (coach && !accessToken) throw Object.assign(new Error('Coach session required'), { status: 401 })
    const response = await request<T>(path, { method, body, signal, ...(coach ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}) })
    return (response && typeof response === 'object' && 'data' in response ? response.data : response) as T
  }
  return {
    lookup: (email: string) => call<Lookup>(`${athletes}/lookup`, 'POST', { email }),
    create: (body: Create) => call<{ athlete: Athlete; invitation: Invitation | null }>(athletes, 'POST', body),
    athletes: (params: Query, signal?: AbortSignal) => call<Page<Athlete>>(athletes + query(params), 'GET', undefined, signal),
    athlete: (id: number, signal?: AbortSignal) => call<Athlete>(`${athletes}/${id}`, 'GET', undefined, signal),
    edit: (id: number, body: Update) => call<Athlete>(`${athletes}/${id}`, 'PATCH', body),
    archive: (id: number) => call<void>(`${athletes}/${id}`, 'DELETE'),
    restore: (id: number) => call<Athlete>(`${athletes}/${id}/restore`, 'POST'),
    invite: (id: number) => call<Invitation>(`${athletes}/${id}/invitations`, 'POST'),
    athleteInvitations: (id: number, params: Query, signal?: AbortSignal) => call<Page<Invitation>>(`${athletes}/${id}/invitations${query(params)}`, 'GET', undefined, signal),
    invitations: (params: Query, signal?: AbortSignal) => call<Page<Invitation>>(invitations + query(params), 'GET', undefined, signal),
    invitation: (id: number, signal?: AbortSignal) => call<Invitation>(`${invitations}/${id}`, 'GET', undefined, signal),
    resend: (id: number) => call<Invitation>(`${invitations}/${id}/resend`, 'POST'),
    revoke: (id: number) => call<void>(`${invitations}/${id}/revoke`, 'POST'),
    start: (code: string, email: string) => call<Session>(sessions, 'POST', { code, email }),
    verify: (id: string, otp: string) => call<Verified>(`${sessions}/${encodeURIComponent(id)}/verify-otp`, 'POST', { otp }),
    complete: (id: string, registrationToken: string, password: string) => call<Accepted>(`${sessions}/${encodeURIComponent(id)}/complete-registration`, 'POST', { registrationToken, password }),
    resendOtp: (id: string) => call<Pick<Session, 'otpExpiresAt'>>(`${sessions}/${encodeURIComponent(id)}/resend-otp`, 'POST'),
  }
}
export type AthleteApi = ReturnType<typeof createAthleteApi>

export function errorKey(error: unknown) {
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