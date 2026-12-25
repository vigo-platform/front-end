import { getAppLanguage } from '../utils/language'
import { useContext, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { writeSeoHead, type PreloadImageOptions } from './head'
import { SeoCaptureContext } from './seo-capture'

export interface SeoProps {
  title: string
  description: string
  path: string
  robots?: string
  image?: string | null
  imageAlt?: string | null
  type?: 'website' | 'profile' | 'article'
  jsonLd?: unknown | null
  canonical?: string | null
  preloadImage?: string | PreloadImageOptions | null
}

export default function Seo(props: SeoProps) {
  const { i18n } = useTranslation()
  const locale = getAppLanguage(i18n)
  const capture = useContext(SeoCaptureContext)
  capture?.({ ...props, locale })
  const jsonLdKey = props.jsonLd ? JSON.stringify(props.jsonLd) : ''
  const preloadKey = props.preloadImage ? JSON.stringify(props.preloadImage) : ''

  useEffect(() => {
    writeSeoHead({ ...props, locale })
    // String keys track structural changes without re-running on object identity alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.title, props.description, props.path, props.robots, props.image, props.imageAlt, props.type, props.canonical, preloadKey, jsonLdKey, locale])

  return null
}
