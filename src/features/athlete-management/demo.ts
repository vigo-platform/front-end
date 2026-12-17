import { createAthleteApi, type Athlete, type Create, type Invitation, type Lookup, type Page, type Profile, type Request, type Session, type Update } from './api'

const initial = Date.now()
const date = (days: number) => new Date(initial + days * 86_400_000).toISOString()
const samples = [
  ['سارا', 'احمدی', 'sara', 'INVITED', 'COACH_ADDED'],
  ['علی', 'رضایی', 'ali', 'CONNECTED', 'PURCHASE'],
  ['مهسا', 'کریمی', 'mahsa', 'MANUAL', 'COACH_ADDED'],
  ['امیرحسین', 'نوری', 'amir', 'CONNECTED', 'COACH_ADDED'],
  ['نازنین', 'محمدی', 'nazanin', 'INVITATION_EXPIRED', 'COACH_ADDED'],
  ['پویا', 'مرادی', 'pouya', 'CONNECTED', 'PURCHASE'],
  ['مریم', 'کاظمی', 'maryam', 'INVITED', 'COACH_ADDED'],
  ['آرمان', 'حسینی', 'arman', 'MANUAL', 'COACH_ADDED'],
  ['هستی', 'صادقی', 'hasti', 'CONNECTED', 'PURCHASE'],
  ['یاسین', 'اکبری', 'yasin', 'MANUAL', 'COACH_ADDED'],
  ['بهار', 'حیدری', 'bahar', 'INVITATION_REVOKED', 'COACH_ADDED'],
  ['کیان', 'عباسی', 'kian', 'CONNECTED', 'PURCHASE'],
  ['ندا', 'عابدی', 'neda', 'MANUAL', 'COACH_ADDED'],
] as const
function fail(status: number, code?: string): never { throw Object.assign(new Error('Preview request failed'), { status, code }) }
function withoutCode(invitation: Invitation) { return Object.fromEntries(Object.entries(invitation).filter(([key]) => key !== 'code')) as Omit<Invitation, 'code'> }
export function makeDemoApi() {
  let athletes: Athlete[] = samples.map(([firstName, lastName, slug, status, source], index) => ({
    id: 125 + index, userId: status === 'CONNECTED' ? 500 + index : null, firstName, lastName, email: `${slug}@example.com`, phoneNumber: index === 2 ? null : `+9891212345${String(60 + index)}`, source, status, description: null, archived: index === 12, createdAt: date(-index - 1),
  }))
  let nextAthlete = 138
  let nextInvite = 801
  let invitations: Invitation[] = []
  const sessionTokens = new Map<string, Session & { invitationId: number; inviteCode?: string; registrationToken?: string; verificationExpires?: number }>()
  const existing: Profile & { id: number } = { id: 582, email: 'taha@example.com', firstName: 'طاها', lastName: 'امینی', phoneNumber: '+989121234567' }
  const findAthlete = (id: number) => athletes.find(item => item.id === id) ?? fail(404)
  const findInvitation = (id: number) => invitations.find(item => item.id === id) ?? fail(404)
  const updateAthlete = (id: number, patch: Partial<Athlete>) => {
    const updated = { ...findAthlete(id), ...patch }
    athletes = athletes.map(item => item.id === id ? updated : item)
    return updated
  }
  const randomCode = () => Math.random().toString(36).slice(2, 7).padEnd(5, '0').toUpperCase()
  const issue = (athlete: Athlete, status: Invitation['status'] = 'PENDING', seededCode?: string) => {
    const { firstName, lastName, email, phoneNumber } = athlete
    const invitation = { id: nextInvite++, athleteId: athlete.id, firstName, lastName, email, phoneNumber, status, createdAt: status === 'EXPIRED' ? date(-5) : date(0), expiresAt: status === 'EXPIRED' ? date(-1) : new Date(Date.now() + 259200000).toISOString(), code: seededCode ?? randomCode() }
    invitations = [invitation, ...invitations]
    if (status === 'PENDING') updateAthlete(athlete.id, { status: 'INVITED' })
    return invitation
  }
  issue(athletes[0], 'PENDING', 'A7K2P')
  issue(athletes[4], 'EXPIRED')
  issue(athletes[6], 'PENDING')
  issue(athletes[10], 'REVOKED')
  issue(athletes[1], 'ACCEPTED')
  function list<T extends Athlete | Invitation>(records: T[], params: URLSearchParams): Page<T> {
    const q = params.get('q')?.toLowerCase()
    const page = Number(params.get('page') ?? 0)
    const size = Number(params.get('size') ?? 20)
    const filtered = records.filter(record => {
      if (params.get('status') && params.get('status') !== record.status) return false
      if ('archived' in record && (record.archived !== (params.get('archived') === 'true') || (params.get('source') && params.get('source') !== record.source))) return false
      if ('athleteId' in record && params.has('athleteId') && Number(params.get('athleteId')) !== record.athleteId) return false
      return !q || `${record.firstName} ${record.lastName} ${record.email ?? ''} ${record.phoneNumber ?? ''}`.toLowerCase().includes(q) || q === String('athleteId' in record ? record.athleteId : record.id)
    }).sort((a, b) => (params.get('sort') === 'createdAt,asc' ? 1 : -1) * a.createdAt.localeCompare(b.createdAt))
    return { content: filtered.slice(page * size, (page + 1) * size), page, size, totalElements: filtered.length, totalPages: Math.ceil(filtered.length / size) }
  }
  const handle = (path: string, method: string, body: unknown): unknown => {
    const url = new URL(path, 'https://example.invalid')
    const parts = url.pathname.split('/').slice(1)
    const params = url.searchParams
    if (parts[2] === 'users') {
      const fields = (body ?? {}) as Record<string, string>
      if (!parts[5]) {
        const invitation = invitations.find(item => item.code?.toUpperCase() === fields.code.toUpperCase() && item.email?.toLowerCase() === fields.email.toLowerCase() && item.status === 'PENDING') ?? fail(404)
        if (Date.parse(invitation.expiresAt) <= Date.now()) fail(409)
        const result = { sessionId: crypto.randomUUID(), maskedEmail: fields.email.replace(/^(.).*(@.+)$/, '$1***$2'), otpExpiresAt: new Date(Date.now() + 300000).toISOString() }
        sessionTokens.set(result.sessionId, { ...result, invitationId: invitation.id, inviteCode: invitation.code })
        return result
      }
      const session = sessionTokens.get(decodeURIComponent(parts[5])) ?? fail(404)
      const invite = findInvitation(session.invitationId)
      if (invite.status !== 'PENDING' || invite.code !== session.inviteCode || Date.parse(invite.expiresAt) <= Date.now()) fail(409)
      if (parts[6] === 'resend-otp') {
        if (session.registrationToken) fail(409)
        session.otpExpiresAt = new Date(Date.now() + 300000).toISOString()
        return { otpExpiresAt: session.otpExpiresAt }
      }
      if (parts[6] === 'verify-otp') {
        if (Date.parse(session.otpExpiresAt) <= Date.now()) fail(409)
        if (fields.otp !== '012345') fail(400, 'INVALID_OTP')
        session.registrationToken = crypto.randomUUID()
        session.verificationExpires = Date.now() + 900000
        return { status: 'OTP_VERIFIED', nextStep: 'SET_PASSWORD', registrationToken: session.registrationToken, expiresIn: 900, invitationStatus: 'PENDING' }
      }
      if (!session.registrationToken || !fields.password || fields.registrationToken !== session.registrationToken || Date.now() >= (session.verificationExpires ?? 0)) fail(409)
      const athlete = updateAthlete(invite.athleteId, { status: 'CONNECTED', userId: 1000 + invite.athleteId })
      invite.status = 'ACCEPTED'
      sessionTokens.delete(session.sessionId)
      return { athleteId: athlete.id, userId: athlete.userId, status: 'CONNECTED', invitationStatus: 'ACCEPTED' }
    }
    const id = Number(parts[5])
    if (parts[4] === 'athlete-invitations') {
      if (!id) return list(invitations.map(withoutCode), params)
      const invitation = findInvitation(id)
      if (!parts[6]) return withoutCode(invitation)
      if (invitation.status !== 'PENDING') fail(409)
      if (parts[6] === 'revoke') { invitation.status = 'REVOKED'; updateAthlete(invitation.athleteId, { status: 'INVITATION_REVOKED' }); return null }
      invitation.code = randomCode()
      invitation.expiresAt = new Date(Date.now() + 259200000).toISOString()
      return { ...invitation }
    }
    if (parts[5] === 'lookup') {
      const email = (body as { email: string }).email.toLowerCase()
      const match = athletes.find(athlete => athlete.email?.toLowerCase() === email)
      const user = email === existing.email ? existing : null
      return { status: match ? match.archived ? 'ARCHIVED' : 'ALREADY_ADDED' : user ? 'FOUND' : 'NOT_FOUND', canBeAdded: !match, user: match ? null : user, athleteId: match?.id ?? null } satisfies Lookup
    }
    if (!id) {
      if (method === 'GET') return list(athletes, params)
      const fields = body as Create
      if (fields.email && athletes.some(athlete => athlete.email?.toLowerCase() === fields.email?.toLowerCase())) fail(409)
      if (fields.sendInvitation && !fields.email) fail(400)
      const user = fields.email?.toLowerCase() === existing.email ? existing : null
      const athlete: Athlete = { id: nextAthlete++, firstName: user?.firstName ?? fields.firstName ?? '', lastName: user?.lastName ?? fields.lastName ?? '', email: fields.email ?? null, phoneNumber: user?.phoneNumber ?? fields.phoneNumber ?? null, description: fields.description ?? null, userId: user?.id ?? null, archived: false, source: 'COACH_ADDED', status: user ? 'CONNECTED' : 'MANUAL', createdAt: new Date().toISOString() }
      athletes = [athlete, ...athletes]
      const invitation = !user && fields.sendInvitation ? issue(athlete) : null
      return { athlete: findAthlete(athlete.id), invitation }
    }
    const athlete = findAthlete(id)
    if (parts[6] === 'restore') return updateAthlete(id, { archived: false })
    if (parts[6] === 'invitations') {
      if (method === 'GET') return list(invitations.filter(item => item.athleteId === id).map(withoutCode), params)
      if (athlete.archived || athlete.userId || !athlete.email || athlete.status === 'INVITED') fail(409)
      return issue(athlete)
    }
    if (method === 'PATCH') {
      const patch = body as Update
      if (patch.email && patch.email !== athlete.email) {
        if (athlete.userId || athletes.some(item => item.id !== id && item.email?.toLowerCase() === patch.email?.toLowerCase())) fail(409)
        invitations.filter(item => item.athleteId === id && item.status === 'PENDING').forEach(item => { item.status = 'REVOKED' })
        return updateAthlete(id, { ...patch, status: athlete.status === 'INVITED' ? 'INVITATION_REVOKED' : athlete.status })
      }
      return updateAthlete(id, patch)
    }
    if (method === 'DELETE') {
      invitations.filter(item => item.athleteId === id && item.status === 'PENDING').forEach(item => { item.status = 'REVOKED' })
      updateAthlete(id, { archived: true, status: athlete.status === 'INVITED' ? 'INVITATION_REVOKED' : athlete.status })
      return null
    }
    return athlete
  }
  const request: Request = async <T>(path: string, options?: Parameters<Request>[1]) => handle(path, options?.method ?? 'GET', options?.body) as T
  return createAthleteApi(request, 'demo-only')
}