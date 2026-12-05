import Logo from '../../../shared/components/Logo'

/** @deprecated Use <Logo /> directly. Kept for existing imports. */
function BrandMark({ onDark = false }: { onDark?: boolean }) {
  return <Logo onDark={onDark} />
}

export default BrandMark
