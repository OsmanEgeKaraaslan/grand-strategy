import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { SIGN_UP_VERSIONS } from '../legal/documents'
import { authRedirects, type AuthRedirectError } from './redirects'
import { AuthContext, describeAuthError, type Auth } from './AuthContext'

export function AuthProvider({
  client,
  initialRedirectError = null,
  initialPasswordRecovery = false,
  children,
}: {
  client: SupabaseClient
  initialRedirectError?: AuthRedirectError | null
  /** The page was opened from a recovery link (see isRecoveryRedirect). */
  initialPasswordRecovery?: boolean
  children: ReactNode
}) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [passwordRecovery, setPasswordRecovery] = useState(initialPasswordRecovery)

  useEffect(() => {
    let active = true
    // Restore a persisted session (localStorage), refreshing it if needed.
    client.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session)
        setLoading(false)
      }
    })
    const { data: subscription } = client.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      if (event === 'SIGNED_OUT') setPasswordRecovery(false)
      setSession(nextSession)
      setLoading(false)
    })
    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [client])

  const auth = useMemo<Auth>(
    () => ({
      session,
      loading,
      passwordRecovery,
      redirectError: initialRedirectError,
      async signIn(email, password, captchaToken) {
        const { error } = await client.auth.signInWithPassword({ email, password, ...captcha(captchaToken) })
        if (error) throw new Error(describeAuthError(error.message))
      },
      async signUp(email, password, displayName, captchaToken) {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            // Read once by the backend when it creates the player profile (validated there).
            // The form requires consent to these versions; the backend records it on first login.
            data: {
              display_name: displayName,
              accepted_terms_version: SIGN_UP_VERSIONS.terms,
              accepted_privacy_version: SIGN_UP_VERSIONS.privacy,
            },
            emailRedirectTo: authRedirects.confirmation(),
            ...(captchaToken ? { captchaToken } : {}),
          },
        })
        if (error) throw new Error(describeAuthError(error.message))
        return data.session ? { status: 'signed-in' } : { status: 'confirmation-required', email }
      },
      async signOut() {
        await client.auth.signOut()
      },
      async accessToken() {
        const { data } = await client.auth.getSession()
        return data.session?.access_token ?? null
      },
      async requestPasswordReset(email, captchaToken) {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: authRedirects.recovery(),
          ...(captchaToken ? { captchaToken } : {}),
        })
        throwIfReportable(error)
      },
      async resendConfirmation(email, captchaToken) {
        const { error } = await client.auth.resend({
          type: 'signup',
          email,
          options: { emailRedirectTo: authRedirects.confirmation(), ...(captchaToken ? { captchaToken } : {}) },
        })
        throwIfReportable(error)
      },
      async updatePassword(newPassword) {
        const { error } = await client.auth.updateUser({ password: newPassword })
        if (error) throw new Error(describeAuthError(error.message))
        setPasswordRecovery(false)
      },
      async reauthenticate(password, captchaToken) {
        const email = session?.user?.email
        if (!email) throw new Error('Your session has ended. Please sign in again.')
        const { error } = await client.auth.signInWithPassword({ email, password, ...captcha(captchaToken) })
        if (error) {
          throw new Error(
            error.message.toLowerCase().includes('invalid login credentials')
              ? 'Your current password is not correct.'
              : describeAuthError(error.message),
          )
        }
      },
    }),
    [client, session, loading, passwordRecovery, initialRedirectError],
  )

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}

/** Supabase's sign-in options with the CAPTCHA token, when there is one. */
function captcha(token: string | undefined) {
  return token ? { options: { captchaToken: token } } : {}
}

/**
 * For the emails that must not reveal whether an address is registered: only throttling and
 * connection failures reach the player; everything else looks like success.
 */
function throwIfReportable(error: { message: string } | null) {
  if (!error) return
  const normalized = error.message.toLowerCase()
  const reportable = ['rate limit', 'for security purposes', 'captcha', 'failed to fetch', 'networkerror', 'load failed']
  if (reportable.some((fragment) => normalized.includes(fragment))) throw new Error(describeAuthError(error.message))
}
