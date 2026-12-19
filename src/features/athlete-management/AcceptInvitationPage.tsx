import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AuthLayout from '../auth/components/AuthLayout'
import { apiRequest } from '../../shared/api/client'
import { createAthleteApi } from './api'
import AcceptAthleteInvitation from './AcceptAthleteInvitation'
import { asciiDigits } from './utils'

const api = createAthleteApi(apiRequest)

export default function AcceptInvitationPage() {
  const [params, setParams] = useSearchParams()
  const [linkCode] = useState(() => {
    const code = params.get('invite_code')
    return code === null ? null : asciiDigits(code.trim()).toUpperCase()
  })

  useEffect(() => {
    if (!params.has('invite_code')) return
    const clean = new URLSearchParams(params)
    clean.delete('invite_code')
    setParams(clean, { replace: true })
  }, [params, setParams])

  return (
    <AuthLayout>
      <AcceptAthleteInvitation api={api} linkCode={linkCode} />
    </AuthLayout>
  )
}
