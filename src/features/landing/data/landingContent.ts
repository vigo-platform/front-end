import type { AccentShape } from './heroMotion'

// Hero artwork, navigation and feature layout only. Localized copy lives in i18n.ts.
export const slides = [
  {
    id: 'coaching',
    shape: 'notch' as AccentShape,
    image: '/landing-hero.webp',
    position: '62% center',
    primary: '/coaches/apply',
    secondary: '/#coaches',
  },
  {
    id: 'training',
    shape: 'shear' as AccentShape,
    image: '/tennis.webp',
    position: '60% center',
    primary: '/register',
    secondary: '/coaches',
  },
  {
    id: 'discovery',
    shape: 'ticket' as AccentShape,
    image: '/images/landing/feature-workout-builder.webp',
    position: '45% center',
    primary: '/coaches',
    secondary: '/#how-it-works',
  },
]

export const coachFeatures = [
  {
    id: 'athletes',
    icon: 'M15 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM16 4a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 4 5v1',
  },
  {
    id: 'plans',
    icon: 'M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 14l3 3 5-6',
  },
  {
    id: 'assessment',
    icon: 'M4 5h16v16H4zM8 9h8M8 13h8M8 17h4M9 3v4m6-4v4',
  },
  {
    id: 'delivery',
    icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M12 18v-7m-3 3 3-3 3 3',
  },
  {
    id: 'subscriptions',
    icon: 'M3 7h18v14H3zM3 11h18M8 3v5m8-5v5M8 16h3m3 0h3',
  },
  {
    id: 'profile',
    icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21v-2a8 7 0 0 1 16 0v2M18 5h3m-1.5-1.5v3',
  },
]

export const athleteSteps = [
  { id: 'findCoach', icon: coachFeatures[0].icon },
  { id: 'choosePlan', icon: coachFeatures[1].icon },
  { id: 'receiveProgram', icon: coachFeatures[3].icon },
]
