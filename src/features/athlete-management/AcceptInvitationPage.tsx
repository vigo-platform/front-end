import AuthLayout from '../auth/components/AuthLayout'
import { apiRequest } from '../../shared/api/client'
import { createAthleteApi } from './api'
import AcceptAthleteInvitation from './AcceptAthleteInvitation'

const api = createAthleteApi(apiRequest)

export default function AcceptInvitationPage() {
  return <AuthLayout><AcceptAthleteInvitation api={api}/></AuthLayout>
}
