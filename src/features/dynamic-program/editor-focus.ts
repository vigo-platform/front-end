/** Reveal native editor disclosures before focusing a hidden issue or newly added row. */
function revealEditorRow(node: HTMLElement) {
  const ancestors: HTMLDetailsElement[] = []
  for (let parent: HTMLElement | null = node; parent; parent = parent.parentElement) {
    if (parent instanceof HTMLDetailsElement && parent.hasAttribute('data-editor-disclosure')) ancestors.unshift(parent)
  }
  for (const disclosure of ancestors) disclosure.open = true
}

/** Exact matching avoids constructing selectors from server-supplied paths. */
export function focusEditorPath(root: ParentNode, path: string): boolean {
  const candidates = Array.from(root.querySelectorAll<HTMLElement>('[data-issue-path]'))
  const container = candidates.find(node => node.dataset.issuePath === path) ??
    candidates.filter(node => path.startsWith(node.dataset.issuePath + '.') || path.startsWith(node.dataset.issuePath + '['))
      .sort((a,b) => (b.dataset.issuePath?.length ?? 0) - (a.dataset.issuePath?.length ?? 0))[0]
  if (!container) return false
  revealEditorRow(container)
  const control = container.matches('input:not(:disabled), textarea:not(:disabled), select:not(:disabled), button:not(:disabled)')
    ? container : container.querySelector<HTMLElement>('input:not(:disabled), textarea:not(:disabled), select:not(:disabled), button:not(:disabled)')
  const target = control ?? container
  revealEditorRow(target)
  if (target.closest('[inert]') || target.tabIndex < 0 && !target.hasAttribute('tabindex')) return false
  target.focus({preventScroll:true})
  target.scrollIntoView({block:'center', behavior:'instant'})
  return document.activeElement === target
}

/** Match the focus behavior of catalog additions for new days and meals. */
export function focusAddedRow(opener: HTMLElement, path: string) {
  const editor = opener.closest('.dp-fieldset')
  requestAnimationFrame(() => {
    if (editor?.isConnected && (document.activeElement === opener || document.activeElement === document.body)) focusEditorPath(editor, path)
  })
}

/** Focus the next (or previous) row's remove control, or the parent's add control.
 * The existing row nodes survive removal because they have stable editor identities. */
export function removeEditorRow(opener: HTMLButtonElement, remove: () => void) {
  const row = opener.closest<HTMLElement>('[data-editor-row]')
  const parent = row?.parentElement
  const siblings = parent ? Array.from(parent.children).filter(el => el.hasAttribute('data-editor-row')) : []
  const index = row ? siblings.indexOf(row) : -1
  const neighbor = siblings[index + 1] ?? siblings[index - 1]
  const target = neighbor?.querySelector<HTMLElement>(':scope > .vg-line [data-row-remove]') ??
    parent?.querySelector<HTMLElement>(':scope > [data-row-add], :scope > [data-row-add-root] [data-catalog-trigger]')
  remove()
  requestAnimationFrame(() => {
    if (target?.isConnected && !target.matches(':disabled') && (document.activeElement === opener || document.activeElement === document.body)) {
      revealEditorRow(target)
      target.focus()
    }
  })
}
