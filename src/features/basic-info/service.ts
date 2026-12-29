import { ApiError, apiRequest } from '../../shared/api/client'
import { validBasicInfo, type BasicInfo, type BasicInfoResponse, type BasicInfoHistory, type BasicInfoResponder } from './model'

function invalid(): never { throw new ApiError(null, 'INVALID_BASIC_INFO_RESPONSE', 502, null) }

const route = (role: BasicInfoResponder, id: number) => `/api/v1/${role === 'COACH' ? 'coaches' : 'users'}/me/subscriptions/${encodeURIComponent(String(id))}/basic-info`
const options = (token: string, signal?: AbortSignal) => ({headers:{Authorization:`Bearer ${token}`},cache:'no-store' as const,signal})
function check(value: BasicInfoResponse, id: number) {
  if (!value || value.subscriptionId !== id || !['REQUIRED','COMPLETED','NOT_REQUIRED'].includes(value.status) ||
    !['ATHLETE','COACH',null].includes(value.responder) ||
    (value.status !== 'NOT_REQUIRED' && value.responder === null) ||
    (value.basicInfo !== null && !validBasicInfo(value.basicInfo)) ||
    (value.status === 'COMPLETED' && !validBasicInfo(value.basicInfo))) invalid()
  return value
}
export const basicInfoService = {
  async get(token: string, role: BasicInfoResponder, id: number, signal?: AbortSignal) {
    const response = await apiRequest<BasicInfoResponse>(route(role,id),options(token,signal))
    if (!response?.success) invalid()
    return check(response.data,id)
  },
  async save(token: string, role: BasicInfoResponder, id: number, basicInfo: BasicInfo) {
    if (!validBasicInfo(basicInfo)) throw new ApiError(null,'VALIDATION_FAILED',400,null)
    const response = await apiRequest<BasicInfoResponse>(route(role,id),{...options(token),method:'PUT',body:basicInfo})
    if (!response?.success) invalid()
    const value = check(response.data,id)
    if (value.status !== 'COMPLETED' || value.responder !== role) invalid()
    return value
  },
  async history(token: string, rosterId: number, signal?: AbortSignal) {
    const response = await apiRequest<BasicInfoHistory>(`/api/v1/coaches/me/athletes/${encodeURIComponent(String(rosterId))}/basic-info/history`, options(token,signal))
    const value = response?.data
    if (!response?.success || value?.rosterAthleteId !== rosterId || !Array.isArray(value.points) ||
      value.points.some(point => !validBasicInfo(point) || !Number.isSafeInteger(point.subscriptionId) || point.subscriptionId <= 0 ||
        !Number.isSafeInteger(point.planId) || point.planId <= 0 || typeof point.planTitle !== 'string' || typeof point.startsAt !== 'string' || !Number.isFinite(Date.parse(point.startsAt)))) invalid()
    return value
  },
}
