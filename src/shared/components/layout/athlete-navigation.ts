import { createContext, type RefObject } from 'react'

// Athlete routes mount different screens with the same sidebar. Keep only the last
// section in this router instance so the indicator can continue across screens.
export const AthleteSelectionContext = createContext<RefObject<string | null> | null>(null)
