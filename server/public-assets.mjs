// Include the split route's styles and static imports in the SSR response.
// Otherwise the HTML would be visible before its route-specific CSS arrives.
export function withPublicAssets(template, location, manifest) {
  const path = location.split(/[?#]/)[0].replace(/\/+$/, '')
  let page
  if (path === '/for-athletes' || path === '/for-coaches') page = 'src/features/landing/pages/GuidePage.tsx'
  else if (path === '/coaches') page = 'src/features/coaches/pages/CoachDirectoryPage.tsx'
  else if (path === '/coaches/apply') page = 'src/features/coaches/pages/CoachApplicationPage.tsx'
  else if (/^\/coaches\/[^/]+\/plans\/[^/]+$/.test(path)) page = 'src/features/coaches/pages/CoachPlanDetailPage.tsx'
  else if (/^\/coaches\/[^/]+$/.test(path)) page = 'src/features/coaches/pages/CoachProfilePage.tsx'
  if (!page) return template

  const seen = new Set(), styles = new Set(), scripts = new Set()
  function collect(key) {
    if (seen.has(key)) return
    seen.add(key)
    const chunk = manifest[key]
    if (!chunk) throw new Error('Public asset manifest entry missing: ' + key)
    for (const dependency of chunk.imports ?? []) collect(dependency)
    for (const css of chunk.css ?? []) styles.add(css)
    scripts.add(chunk.file)
  }
  collect(page)
  const tags = [
    ...[...styles].filter(file => !template.includes(`href="/${file}"`)).map(file => `<link rel="stylesheet" crossorigin href="/${file}">`),
    ...[...scripts].filter(file => !template.includes(`href="/${file}"`) && !template.includes(`src="/${file}"`)).map(file => `<link rel="modulepreload" crossorigin href="/${file}">`),
  ]
  return template.replace('</head>', () => tags.join('\n') + '\n</head>')
}
