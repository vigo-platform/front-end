import { createContext } from 'react'
import type { ProgramIssue } from './types'
export const IssueContext = createContext<ProgramIssue[]>([])
