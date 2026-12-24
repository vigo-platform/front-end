import { createContext } from 'react'
import type { CoachDirectoryPage, CoachProfile, CoachPublicPlanDetail } from '../../features/coaches/types/coach.types'

export interface PublicPageData {
  path: string
  status: 200 | 404 | 503
  directory?: CoachDirectoryPage
  coach?: CoachProfile
  plan?: CoachPublicPlanDetail
  error?: string
}

export const PublicDataContext = createContext<PublicPageData | null>(null)

export function directoryPage(search: string): number {
  const value = new URLSearchParams(search).get('page')
  if (!value || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) return 0
  return Number(value) - 1
}
export function directoryPath(page: number): string {
  return page > 0 ? `/coaches?page=${page + 1}` : '/coaches'
}
