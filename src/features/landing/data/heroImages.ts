import { HOME_HERO_PRELOAD } from '../../../shared/seo/site.ts'

export interface HeroImageSources {
  srcSet: string
  sizes: string
  width: number
  height: number
}

const HERO_SIZES = HOME_HERO_PRELOAD.sizes

const HERO_SOURCES: Record<string, HeroImageSources> = {
  '/landing-hero.webp': {
    srcSet: HOME_HERO_PRELOAD.srcSet,
    sizes: HERO_SIZES,
    width: 1920,
    height: 1281,
  },
  '/tennis.webp': {
    srcSet: [
      '/images/hero/tennis-480.webp 480w',
      '/images/hero/tennis-640.webp 640w',
      '/images/hero/tennis-960.webp 960w',
      '/images/hero/tennis-1400.webp 1400w',
    ].join(', '),
    sizes: HERO_SIZES,
    width: 1400,
    height: 933,
  },
  '/images/landing/feature-workout-builder.webp': {
    srcSet: [
      '/images/hero/workout-builder-480.webp 480w',
      '/images/hero/workout-builder-640.webp 640w',
      '/images/hero/workout-builder-960.webp 960w',
      '/images/hero/workout-builder-1400.webp 1400w',
      '/images/hero/workout-builder-1600.webp 1600w',
    ].join(', '),
    sizes: HERO_SIZES,
    width: 1400,
    height: 934,
  },
}

const FALLBACK_SOURCES: HeroImageSources = {
  srcSet: '',
  sizes: HERO_SIZES,
  width: 1400,
  height: 934,
}

export function getHeroImageSources(src: string): HeroImageSources {
  return HERO_SOURCES[src] ?? FALLBACK_SOURCES
}

export const TRAINING_FEEDBACK_SOURCES = {
  srcSet: '/images/hero/training-feedback-480.webp 480w, /images/hero/training-feedback-640.webp 640w',
  sizes: '(max-width: 760px) 100vw, (max-width: 1400px) 45vw, 600px',
  width: 1400,
  height: 933,
}

/** LCP hero preload attributes — must stay aligned with the first slide's srcSet/sizes. */
export const HERO_LCP_PRELOAD = {
  href: HOME_HERO_PRELOAD.href,
  imagesrcset: HOME_HERO_PRELOAD.srcSet,
  imagesizes: HOME_HERO_PRELOAD.sizes,
}
