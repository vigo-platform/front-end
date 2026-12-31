import type { ComponentProps } from 'react'
import { getHeroImageSources, type LandingPhoto } from '../data/heroImages'

type Props = Omit<ComponentProps<'img'>, 'src' | 'srcSet' | 'alt'> & { src: LandingPhoto }

export default function LandingImage({ src, sizes, ...props }: Props) {
  const sources = getHeroImageSources(src)
  return (
    <picture>
      <source type="image/avif" srcSet={sources.srcSet} sizes={sizes ?? sources.sizes} />
      <img {...props} src={src} width={sources.width} height={sources.height} alt="" />
    </picture>
  )
}
