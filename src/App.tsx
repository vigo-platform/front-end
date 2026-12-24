import UploadProgress from './shared/components/feedback/UploadProgress'
import { BrowserRouter, StaticRouter } from 'react-router-dom'
import './App.css'
import AppRouter from './app/router'
import { AuthProvider } from './features/auth/context/AuthContext'
import { ThemeProvider } from './shared/theme/ThemeProvider'
import RouteSeoDefaults from './shared/seo/RouteSeoDefaults'
import { PublicDataContext, type PublicPageData } from './shared/ssr/public-data'
import { useEffect, useState } from 'react'
import i18n from './i18n'

function RestoreLanguage({ hydrated }: { hydrated: boolean }) {
  useEffect(() => {
    if (!hydrated) return
    try {
      const preferred = localStorage.getItem('vigo-language')
      if (preferred?.startsWith('en')) void i18n.changeLanguage('en')
    } catch { /* Storage is optional. */ }
  }, [hydrated])
  return null
}

function App({ serverLocation, publicData = null }: { serverLocation?: string; publicData?: PublicPageData | null }) {
  const hydrated = publicData !== null
  const [hydrationData, setHydrationData] = useState(publicData)
  useEffect(() => {
    // Public pages capture their initial data on mount. Subsequent route mounts must load fresh data.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (publicData) setHydrationData(null)
  }, [publicData])
  const content = (
    <AuthProvider>
      <RestoreLanguage hydrated={hydrated} />
      <RouteSeoDefaults />
      <AppRouter />
      <UploadProgress />
    </AuthProvider>
  )
  return (
    <PublicDataContext.Provider value={hydrationData}>
      <ThemeProvider hydrating={hydrated}>
        {serverLocation !== undefined ? <StaticRouter location={serverLocation}>{content}</StaticRouter> : <BrowserRouter>{content}</BrowserRouter>}
      </ThemeProvider>
    </PublicDataContext.Provider>
  )
}

export default App
