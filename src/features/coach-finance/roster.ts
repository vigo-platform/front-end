import type { Athlete } from '../athlete-management/api'
export function athleteName(athlete: Athlete) { return [athlete.firstName, athlete.lastName].filter(Boolean).join(' ') }
