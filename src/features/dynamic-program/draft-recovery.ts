import type { DraftDocument, ProgramKind } from './types'

export interface RecoverableDraft {
  draftVersion: number
  allowed: ProgramKind[]
  assessment: number | null
  content: DraftDocument
}

/** Exists only in the authenticated coach workspace instance. Never persisted, sent
 * to the server or shared across auth scopes. Browser-history navigation within that
 * workspace can unmount the editor without losing the latest unsaved local edits. */
export class DraftRecoveryStore {
  private drafts = new Map<number, RecoverableDraft>()
  private readonly enabled: boolean
  constructor(enabled: boolean) { this.enabled = enabled }
  get(id: number) { return this.enabled ? this.drafts.get(id) : undefined }
  keep(id: number, draft: RecoverableDraft) { if (this.enabled) this.drafts.set(id, draft) }
  discard(id: number) { this.drafts.delete(id) }
  clear() { this.drafts.clear() }
}

export function recoveryMatches(candidate: RecoverableDraft, draftVersion: number, allowed: ProgramKind[]) {
  return candidate.draftVersion === draftVersion && candidate.allowed.length === allowed.length &&
    candidate.allowed.every(kind => allowed.includes(kind))
}
