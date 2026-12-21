/** Match Auth's PasswordPolicy: eight UTF-16 characters, not blank,
 * and no more than 72 UTF-8 bytes (bcrypt limit). */
export function passwordRequirements(password: string) {
  return { min: password.length >= 8 && password.trim().length > 0, max: new TextEncoder().encode(password).length <= 72 }
}

export function passwordErrorKey(password: string): string | null {
  const { min, max } = passwordRequirements(password)
  if (!min) return 'errors.passwordTooShort'
  if (!max) return 'errors.passwordLength'
  return null
}
