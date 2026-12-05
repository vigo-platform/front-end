import type { AdminCoachApplication, AdminPage, AdminUser } from '../types/admin.types'
import type { AthleteNotification } from '../../athlete-workouts/services/notification.service'
import type { StoredFile } from '../../storage/types/storage.types'

export const previewAdmin: AdminUser = {
  user_id: '00000000-0000-4000-8000-000000000900', email: 'admin@vigo.example', display_name: 'Morgan Lee',
  phone: '+1 202 555 0199', avatar_url: null, birth_date: '1984-09-22', gender: 'OTHER', role: 'ADMIN', status: 'ACTIVE',
  created_at: '2024-01-12T09:30:00Z', updated_at: '2026-11-01T12:00:00Z',
}
export const previewAdminUsers: AdminUser[] = [
  previewAdmin,
  { user_id: '00000000-0000-4000-8000-000000000101', email: 'alex.morgan@example.com', display_name: 'Alex Morgan', phone: '+1 202 555 0142', birth_date: '1998-06-18', gender: 'FEMALE', role: 'ATHLETE', status: 'ACTIVE', created_at: '2025-08-14T09:30:00Z', updated_at: '2026-11-01T12:00:00Z' },
  { user_id: '00000000-0000-4000-8000-000000000202', email: 'jordan.davis@example.com', display_name: 'Jordan Davis', phone: '+1 202 555 0178', birth_date: '1992-04-18', gender: 'MALE', role: 'COACH', status: 'ACTIVE', created_at: '2024-03-12T09:30:00Z', updated_at: '2026-11-01T12:00:00Z' },
  { user_id: '00000000-0000-4000-8000-000000000303', email: 'taylor.reed@example.com', display_name: 'Taylor Reed', phone: '+1 202 555 0111', birth_date: '1995-02-03', gender: 'FEMALE', role: 'ATHLETE', status: 'SUSPENDED', created_at: '2025-02-20T09:30:00Z', updated_at: '2026-10-28T12:00:00Z' },
  { user_id: '00000000-0000-4000-8000-000000000404', email: 'casey.lee@example.com', display_name: 'Casey Lee', phone: '+1 202 555 0122', birth_date: '2000-07-14', gender: 'MALE', role: 'ATHLETE', status: 'ACTIVE', created_at: '2026-03-05T09:30:00Z', updated_at: '2026-11-02T12:00:00Z' },
]
export const previewCoachApplications: AdminCoachApplication[] = [
  { coach_id: '00000000-0000-4000-8000-000000000501', display_name: 'Jamie Carter', headline: 'Strength & Conditioning Coach', bio: 'I help athletes build sustainable strength and improve movement quality through structured, progressive training.', specialties: ['Strength Training', 'Conditioning', 'Mobility'], experience_years: 7, certifications: [{ title: 'Certified Strength and Conditioning Specialist', issuer: 'NSCA', year: 2022 }], instagram_handle: 'jamie.moves', status: 'PENDING', active_athletes_count: 0, created_at: '2026-11-02T10:00:00Z' },
  { coach_id: '00000000-0000-4000-8000-000000000502', display_name: 'Riley Brooks', headline: 'Mobility Coach', bio: 'A mobility coach focused on helping recreational athletes move with confidence and build consistent habits.', specialties: ['Mobility', 'Recovery'], experience_years: 5, status: 'PENDING', active_athletes_count: 0, created_at: '2026-11-04T13:20:00Z' },
  { coach_id: '00000000-0000-4000-8000-000000000503', display_name: 'Sam Rivera', headline: 'Performance Coach', bio: 'Supporting athletes with practical performance training and long-term development.', specialties: ['Performance', 'Conditioning'], experience_years: 9, status: 'APPROVED', active_athletes_count: 12, created_at: '2026-10-12T08:00:00Z' },
]
export function makePreviewPage<T>(items: T[], page = 0, size = 10): AdminPage<T> {
  return { page, size, total_elements: items.length, total_pages: Math.max(1, Math.ceil(items.length / size)), content: items.slice(page * size, (page + 1) * size) }
}

export const previewAdminFiles: StoredFile[] = [
  {
    file_id: 'preview-admin-file-001',
    coach_id: '00000000-0000-4000-8000-000000000202',
    athlete_id: '00000000-0000-4000-8000-000000000101',
    category: 'WORKOUT',
    title: 'Strength plan · Week 4',
    description: 'The current training plan assigned to an active athlete.',
    latest_version: 3,
    content_type: 'application/pdf',
    size_bytes: 524288,
    created_at: '2026-10-20T09:00:00Z',
    updated_at: '2026-11-01T10:30:00Z',
  },
  {
    file_id: 'preview-admin-file-002',
    coach_id: '00000000-0000-4000-8000-000000000202',
    athlete_id: '00000000-0000-4000-8000-000000000404',
    category: 'DIET',
    title: 'Nutrition guide',
    description: 'A sample nutrition guide for an active subscription.',
    latest_version: 2,
    content_type: 'application/pdf',
    size_bytes: 786432,
    created_at: '2026-10-24T11:00:00Z',
    updated_at: '2026-11-02T08:15:00Z',
  },
]

export const previewAdminNotifications: AthleteNotification[] = [
  {
    id: 'preview-admin-note-001',
    title: 'New coach application',
    body: 'Jamie Carter submitted a coaching application for review.',
    created_at: '2026-12-04T10:00:00Z',
    read_at: null,
  },
  {
    id: 'preview-admin-note-002',
    title: 'Account status updated',
    body: 'Taylor Reed’s account was suspended by an administrator.',
    created_at: '2026-12-03T08:30:00Z',
    read_at: '2026-12-03T09:00:00Z',
  },
]
