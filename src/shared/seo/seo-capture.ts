import { createContext } from 'react'
import type { WriteSeoOptions } from './head'
export const SeoCaptureContext = createContext<((props: WriteSeoOptions & { locale: string }) => void) | null>(null)
