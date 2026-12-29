import type { CatalogKind } from './types'

const paths = {
  exercises: 'M6 4v16M3 8v8m15-12v16m3-12v8M6 12h12',
  foods: 'M4 13h16a8 8 0 0 1-16 0ZM3 13h18M10 10c-1-4 3-6 7-6 0 4-2 7-6 7M7 20h10',
  supplements: 'M8 3h8v4H8zM7 7h10l2 3v10a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V10l2-3Zm5 5v5m-2.5-2.5h5',
  trash: 'M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 8v2m4-2v2',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5zM12 14v3',
} as const

export default function CatalogIcon({ name, size = 22 }: { name: CatalogKind | 'trash' | 'lock'; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={paths[name]}/></svg>
}
