import type { DraftDocument, ProgramKind } from './types'
import { sameProgramKinds } from './model'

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
  private files = new Map<number, Record<string, File | null>>()
  private operations = new Map<number, { done: Promise<void>; finish: () => void }>()
  private readonly enabled: boolean
  constructor(enabled: boolean) { this.enabled = enabled }
  get(id: number) { return this.enabled ? this.drafts.get(id) : undefined }
  keep(id: number, draft: RecoverableDraft) { if (this.enabled) this.drafts.set(id, draft) }
  discard(id: number) { this.drafts.delete(id) }
  getFiles(id: number) { return this.enabled ? this.files.get(id) : undefined }
  keepFiles(id: number, files: Record<string, File | null>) {
    if (this.enabled && Object.values(files).some(Boolean)) this.files.set(id, { ...files })
    else this.files.delete(id)
  }
  /** A POP can unmount the delivery component while a request is still in flight.
   * Keep the lock in the workspace so a remount waits before reading or writing. */
  begin(id: number) {
    if (!this.enabled) return true
    if (this.operations.has(id)) return false
    let finish!: () => void
    const done=new Promise<void>(resolve=>{finish=resolve})
    this.operations.set(id,{done,finish})
    return true
  }
  end(id: number) {
    const operation=this.operations.get(id)
    this.operations.delete(id)
    operation?.finish()
  }
  whenIdle(id: number) { return this.operations.get(id)?.done ?? Promise.resolve() }
  discardDelivery(id: number) { this.discard(id); this.files.delete(id) }
  clear() { this.drafts.clear(); this.files.clear() }
}

export function recoveryMatches(candidate: RecoverableDraft, draftVersion: number, allowed: ProgramKind[]) {
  return candidate.draftVersion === draftVersion && sameProgramKinds(candidate.allowed, allowed)
}
