import { useEffect } from 'react'
import { BrowserRouter, useLocation } from 'react-router-dom'
import './App.css'
import AppRouter from './app/router'
import { AuthProvider } from './features/auth/context/AuthContext'

/** Every route change starts at the top of the page. */
function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return null
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
