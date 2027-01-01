import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { AuthRedirectError } from './redirects'

/** Result of a sign-up: either signed in immediately, or waiting for email confirmation. */
export type SignUpResult = { status: 'signed-in' } | { status: 'confirmation-required'; email: string }

/**
 * Everything the UI may do with authentication. Supabase is used for identity only; all game
 * data goes through the Spring API (see api/client.ts), authenticated with accessToken().
 */
export interface Auth {
  session: Session | null
  /** True until the stored session (if any) has been restored. */
  loading: boolean
  /** The session came from a password-recovery link: the player should choose a new password. */
  passwordRecovery: boolean
  /** An email link (confirmation, recovery) that Supabase rejected, e.g. because it expired. */
  redirectError: AuthRedirectError | null
  /**
   * Every method that talks to Supabase on behalf of a not-yet-proven person takes the CAPTCHA token
   * of the form (Turnstile; components/Captcha.tsx) when CAPTCHA protection is on.
   */
  signIn(email: string, password: string, captchaToken?: string): Promise<void>
  signUp(email: string, password: string, displayName: string, captchaToken?: string): Promise<SignUpResult>
  signOut(): Promise<void>
  /** A current (auto-refreshed) access token, or null when signed out. */
  accessToken(): Promise<string | null>
  /**
   * Asks Supabase to email a recovery link. Never reveals whether the address has an account: only
   * rate-limit and connection problems are reported.
   */
  requestPasswordReset(email: string, captchaToken?: string): Promise<void>
  /** Sends the sign-up confirmation email again; as enumeration-safe as requestPasswordReset. */
  resendConfirmation(email: string, captchaToken?: string): Promise<void>
  /** Sets a new password for the signed-in (or recovering) user. */
  updatePassword(newPassword: string): Promise<void>
  /** Confirms the current password by signing in again, which also refreshes the session's sign-in time. */
  reauthenticate(password: string, captchaToken?: string): Promise<void>
}

const AuthContext = createContext<Auth | null>(null)

export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return auth
}

export { AuthContext }

/** Turns Supabase's messages into player-facing text. */
export function describeAuthError(message: string): string {
  const normalized = message.toLowerCase()
  if (normalized.includes('for security purposes')) return 'Please wait a minute before requesting another email.'
  if (normalized.includes('captcha')) return 'The check that you are human did not succeed. Please complete it and try again.'
  if (normalized.includes('should be different from the old')) return 'Choose a password different from your current one.'
  if (normalized.includes('auth session missing') || normalized.includes('session_not_found')) {
    return 'Your sign-in link has expired. Please request a new one.'
  }
  if (normalized.includes('invalid login credentials')) return 'Wrong email or password.'
  if (normalized.includes('email not confirmed')) return 'Please confirm your email address first — check your inbox.'
  if (normalized.includes('already registered')) return 'An account with this email already exists. Try signing in.'
  if (normalized.includes('password should be')) return 'That password is too weak. Use at least 8 characters.'
  if (normalized.includes('rate limit')) return 'Too many attempts. Please wait a moment and try again.'
  if (normalized.includes('failed to fetch') || normalized.includes('networkerror') || normalized.includes('load failed')) {
    return 'Cannot reach the sign-in service. Check your connection and try again.'
  }
  return message
}
