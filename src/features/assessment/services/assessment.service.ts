import { apiRequest } from '../../../shared/api/client'
import type { AssessmentForm, SaveAssessmentRequest } from '../types/assessment.types'

const auth = (accessToken: string) => ({
  headers: { Authorization: `Bearer ${accessToken}` },
})

function assessmentPath(owner: 'users' | 'coaches', subscriptionId: number | string) {
  return `/api/v1/${owner}/me/subscriptions/${encodeURIComponent(String(subscriptionId))}/assessment`
}

export const assessmentService = {
  async getAthleteAssessment(accessToken: string, subscriptionId: number) {
    return (await apiRequest<AssessmentForm>(
      assessmentPath('users', subscriptionId),
      auth(accessToken),
    )).data
  },

  async getCoachAssessment(accessToken: string, subscriptionId: number) {
    return (await apiRequest<AssessmentForm>(
      assessmentPath('coaches', subscriptionId),
      auth(accessToken),
    )).data
  },

  async saveAthleteAssessment(accessToken: string, subscriptionId: number, body: SaveAssessmentRequest) {
    return (await apiRequest<AssessmentForm>(
      assessmentPath('users', subscriptionId),
      { ...auth(accessToken), method: 'PUT', body },
    )).data
  },
}
