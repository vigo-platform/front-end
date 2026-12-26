/** Exact matching avoids constructing selectors from server-supplied paths. */
export function focusEditorPath(root: ParentNode, path: string): boolean {
  const candidates = Array.from(root.querySelectorAll<HTMLElement>('[data-issue-path]'))
  const container = candidates.find(node => node.dataset.issuePath === path) ??
    candidates.filter(node => path.startsWith(node.dataset.issuePath + '.') || path.startsWith(node.dataset.issuePath + '['))
      .sort((a,b) => (b.dataset.issuePath?.length ?? 0) - (a.dataset.issuePath?.length ?? 0))[0]
  if (!container) return false
  const control = container.matches('input:not(:disabled), textarea:not(:disabled), select:not(:disabled), button:not(:disabled)')
    ? container : container.querySelector<HTMLElement>('input:not(:disabled), textarea:not(:disabled), select:not(:disabled), button:not(:disabled)')
  const target = control ?? container
  if (target.closest('[inert]') || target.tabIndex < 0 && !target.hasAttribute('tabindex')) return false
  target.focus({preventScroll:true})
  target.scrollIntoView({block:'center', behavior:'instant'})
  return document.activeElement === target
}
