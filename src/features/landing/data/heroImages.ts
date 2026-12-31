import { HOME_HERO_PRELOAD } from '../../../shared/seo/site.ts'

const candidates = (name: string, widths = [480, 640, 960, 1440]) =>
  widths.map(width => `/images/hero/${name}-${width}.avif ${width}w`).join(', ')

// Dedicated square carousel artwork; legacy photos are still shared by other pages.
const square = { width: 1200, height: 1200 }
const photos = {
  '/images/hero/slider-gym.webp': { ...square, srcSet: HOME_HERO_PRELOAD.srcSet },
  '/images/hero/slider-bar.webp': { ...square, srcSet: candidates('slider-bar') },
  '/images/hero/slider-coach.webp': { ...square, srcSet: candidates('slider-coach') },
  '/landing-hero.webp': { srcSet: candidates('gym', [480, 640, 960, 1440, 1600]), width: 1920, height: 1281 },
  '/images/landing/training-cycle-background.webp': { srcSet: candidates('bar'), width: 960, height: 720 },
  '/images/findingCoach.webp': { srcSet: candidates('kit'), width: 960, height: 688 },
  '/images/landing/feature-workout-execution.webp': { srcSet: candidates('rack', [480, 960]), width: 1033, height: 1400 },
}

export type LandingPhoto = keyof typeof photos

export function getHeroImageSources(src: LandingPhoto) {
  return { ...photos[src], sizes: HOME_HERO_PRELOAD.sizes }
}

export const HERO_LCP_PRELOAD = {
  href: HOME_HERO_PRELOAD.href,
  imagesrcset: HOME_HERO_PRELOAD.srcSet,
  imagesizes: HOME_HERO_PRELOAD.sizes,
}
