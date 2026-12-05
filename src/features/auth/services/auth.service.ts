import { apiRequest } from '../../../shared/api/client'
import type {
  LoginPasswordRequest, LoginOtpEmailRequest, LoginOtpPhoneRequest,
  LoginResponseData, VerifyOtpRequest, SignupInitiateRequest,
  ContactOtpChallenge, SignupVerifyRequest, SignupVerifyResponse,
  SignupCompleteRequest, RegisteredAccount, RefreshTokenRequest,
  RefreshTokenResponse, ResetPasswordInitiateRequest,
  ResetPasswordInitiateResponse, ResetPasswordVerifyRequest,
  ResetPasswordVerifyResponse, ResetPasswordCompleteRequest,
  PasswordResetCompleteResponse, PasswordChangeInitiateRequest,
  PasswordChangeInitiateResponse, PasswordChangeVerifyResponse,
  PasswordChangeCompleteRequest, PasswordUpdatedResponse,
  ExpiredPasswordCompleteResponse, AuthSettings,
} from '../types/auth.types'

const AUTH_BASE = '/api/v1/auth'

// HTTP 2xx alone does not establish successful authentication or a completed
// account operation. Preserve existing ApiError handling for non-2xx responses.
async function authRequest<T>(...args: Parameters<typeof apiRequest<T>>) {
  const response = await apiRequest<T>(...args)
  if (response?.success !== true) {
    throw new Error('Invalid authentication response')
  }
  return response
}

function bearer(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` }
}

export const authService = {
  loginWithPassword(data: LoginPasswordRequest) {
    return authRequest<LoginResponseData>(`${AUTH_BASE}/login-password`, { method: 'POST', body: data })
  },
  loginWithEmailOtp(data: LoginOtpEmailRequest) {
    return authRequest<LoginResponseData>(`${AUTH_BASE}/login-otp-email`, { method: 'POST', body: data })
  },
  loginWithPhoneOtp(data: LoginOtpPhoneRequest) {
    return authRequest<LoginResponseData>(`${AUTH_BASE}/login-otp-phone`, { method: 'POST', body: data })
  },
  verifyOtp(data: VerifyOtpRequest) {
    return authRequest<LoginResponseData>(`${AUTH_BASE}/verify`, { method: 'POST', body: data })
  },
  initiateSignup(data: SignupInitiateRequest) {
    return authRequest<ContactOtpChallenge>(`${AUTH_BASE}/register/initiate`, { method: 'POST', body: data })
  },
  verifySignup(data: SignupVerifyRequest) {
    return authRequest<SignupVerifyResponse>(`${AUTH_BASE}/register/verify`, { method: 'POST', body: data })
  },
  completeSignup(data: SignupCompleteRequest) {
    return authRequest<RegisteredAccount>(`${AUTH_BASE}/register/complete`, { method: 'POST', body: data })
  },
  refreshToken(data: RefreshTokenRequest, signal?: AbortSignal) {
    return authRequest<RefreshTokenResponse>(`${AUTH_BASE}/refresh`, { method: 'POST', body: data, signal })
  },
  logout(accessToken: string, signal?: AbortSignal) {
    return authRequest<null>(`${AUTH_BASE}/logout`, { method: 'POST', headers: bearer(accessToken), signal })
  },
  logoutAll(accessToken: string) {
    return authRequest<null>(`${AUTH_BASE}/logout-all`, { method: 'POST', headers: bearer(accessToken) })
  },
  initiatePasswordChange(data: PasswordChangeInitiateRequest, accessToken: string) {
    return authRequest<PasswordChangeInitiateResponse>(`${AUTH_BASE}/password/change/initiate`, {
      method: 'POST', headers: bearer(accessToken), body: data,
    })
  },
  verifyPasswordChange(data: VerifyOtpRequest, accessToken: string) {
    return authRequest<PasswordChangeVerifyResponse>(`${AUTH_BASE}/password/change/verify`, {
      method: 'POST', headers: bearer(accessToken), body: data,
    })
  },
  completePasswordChange(data: PasswordChangeCompleteRequest, accessToken: string) {
    return authRequest<PasswordUpdatedResponse>(`${AUTH_BASE}/password/change/complete`, {
      method: 'POST', headers: bearer(accessToken), body: data,
    })
  },
  completeExpiredPassword(data: PasswordChangeCompleteRequest) {
    return authRequest<ExpiredPasswordCompleteResponse>(`${AUTH_BASE}/password/expired/complete`, {
      method: 'POST', body: data,
    })
  },
  initiatePasswordReset(data: ResetPasswordInitiateRequest) {
    return authRequest<ResetPasswordInitiateResponse>(`${AUTH_BASE}/password/reset/initiate`, { method: 'POST', body: data })
  },
  verifyPasswordReset(data: ResetPasswordVerifyRequest) {
    return authRequest<ResetPasswordVerifyResponse>(`${AUTH_BASE}/password/reset/verify`, { method: 'POST', body: data })
  },
  completePasswordReset(data: ResetPasswordCompleteRequest) {
    return authRequest<PasswordResetCompleteResponse>(`${AUTH_BASE}/password/reset/complete`, { method: 'POST', body: data })
  },
  getSettings() {
    return authRequest<AuthSettings>(`${AUTH_BASE}/settings`)
  },
}
