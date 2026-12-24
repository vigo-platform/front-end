// Only anonymous public endpoints; never forward visitor credentials into SSR or sitemap.
export class PublicApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
function isVisiblePlan(plan) {
  return plan && plan.is_active !== false && plan.isActive !== false && plan.is_archived !== true && plan.isArchived !== true && plan.privateOnly !== true && plan.private_only !== true
}
export function createPublicApi(baseUrl, normalizeCoachProfile) {
  const base = baseUrl.replace(/\/+$/, '')
  async function get(path) {
    try {
      const response = await fetch(`${base}${path}`, {
        headers: { Accept: 'application/json', 'Accept-Language': 'fa' },
        signal: AbortSignal.timeout(8000),
      })
      if (response.status === 404 || response.status === 410) throw new PublicApiError(404, 'Not found')
      if (!response.ok) throw new PublicApiError(503, `Upstream HTTP ${response.status}`)
      const payload = await response.json()
      if (!payload || payload.success === false || !payload.data || typeof payload.data !== 'object') throw new PublicApiError(503, 'Invalid public API response')
      return payload.data
    } catch (error) {
      if (error instanceof PublicApiError) throw error
      throw new PublicApiError(503, 'Public API unavailable')
    }
  }
  async function directory(page, size = 20) {
    const data = await get(`/api/v1/coaches?page=${page}&size=${size}`)
    if (!Array.isArray(data.content) || !Number.isSafeInteger(data.totalPages) || data.totalPages < 0 || !Number.isSafeInteger(data.totalElements)) {
      throw new PublicApiError(503, 'Invalid directory response')
    }
    if (page >= Math.max(1, data.totalPages)) throw new PublicApiError(404, 'Page not found')
    if (data.page !== page) throw new PublicApiError(503, 'Invalid directory page')
    return { page: data.page, size: data.size ?? size, totalPages: data.totalPages, totalElements: data.totalElements,
      content: data.content.map(item => {
        if (!Number.isSafeInteger(Number(item.coachId)) || Number(item.coachId) <= 0) throw new PublicApiError(503, 'Invalid coach ID')
        // Explicit public fields only, shared by SSR and hydration.
        const keys = ['coachId', 'displayName', 'headline', 'bio', 'specialties', 'experienceYears', 'certifications', 'instagramHandle', 'resultImageUrls', 'avatarUrl', 'profile_image_url', 'minPlanPrice', 'has_active_plan', 'price', 'compare_at_price', 'currency', 'activeAthletesCount', 'createdAt', 'updatedAt']
        return { ...Object.fromEntries(keys.map(key => [key, item[key]])), coachId: Number(item.coachId) }
      }),
    }
  }
  async function coach(id) {
    const data = await get(`/api/v1/coaches/${id}/card`)
    const coach = normalizeCoachProfile({ ...data, plans: Array.isArray(data.plans) ? data.plans.filter(isVisiblePlan) : data.plans }, String(id))
    if (coach.status && coach.status !== 'APPROVED') throw new PublicApiError(404, 'Coach not published')
    if (Number(coach.coach_id) !== Number(id) || !coach.display_name.trim()) throw new PublicApiError(503, 'Invalid coach response')
    if (!Array.isArray(data.plans) && (data.has_active_plan || data.hasActivePlan)) throw new PublicApiError(503, 'Missing public plans')
    const { rejection_reason: _private, ...publicCoach } = coach
    publicCoach.certifications = (publicCoach.certifications ?? []).map(({ title, issuer, year }) => ({ title, issuer, year }))
    return publicCoach
  }
  async function plan(coachId, planId) {
    const data = await get(`/api/v1/coaches/${coachId}/plan/${planId}`)
    if (!isVisiblePlan(data)) throw new PublicApiError(404, 'Plan not published')
    if (Number(data.id) !== Number(planId) || Number(data.coach_id) !== Number(coachId) || typeof data.title !== 'string' || !data.title.trim()) throw new PublicApiError(503, 'Invalid plan response')
    const keys = ['id','coach_id','title','summary','description','price','compare_at_price','currency','duration_days','first_delivery_days','is_recommended','display_order','includes','features','general_fields']
    return Object.fromEntries(keys.map(key => [key, data[key]]))
  }
  return { directory, coach, plan }
}
