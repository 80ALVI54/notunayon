import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'
import { ApiError, api, errorMessage } from '../api.ts'
import { useApp } from '../context/useApp.ts'
import { dashboardPathFor } from '../data/constants.ts'
import AuthLayout from '../components/block/AuthLayout.tsx'
import Button from '../components/ui/Button.tsx'
import { Field, PasswordField } from '../components/ui/FormFields.tsx'
import SuccessState from '../components/ui/SuccessState.tsx'

export default function Login() {
  const { t } = useTranslation()
  const { user, login, loading } = useApp()
  const navigate = useNavigate()
  const [identity, setIdentity] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [forgot, setForgot] = useState(false)
  const [resetLink, setResetLink] = useState('')
  const [unverifiedEmail, setUnverifiedEmail] = useState('')
  const [resendBusy, setResendBusy] = useState(false)
  const [resendMessage, setResendMessage] = useState('')
  const [resendDevLink, setResendDevLink] = useState('')

  if (!loading && user && !forgot) {
    return <Navigate to={dashboardPathFor(user.role)} replace />
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const identifier = (data.get('identity')?.toString() || identity).trim()
    const password = data.get('password')?.toString() || ''
    if (!identifier || !password) {
      setError('Enter your email or phone and password.')
      return
    }
    setSubmitting(true)
    setError('')
    setUnverifiedEmail('')
    setResendMessage('')
    setResendDevLink('')
    try {
      const account = await login(identifier, password)
      navigate(dashboardPathFor(account.role))
    } catch (err) {
      if (err instanceof ApiError && err.code === 'email_not_verified') {
        setUnverifiedEmail(identifier)
        setError('Please verify your email address before logging in.')
      } else {
        setError(errorMessage(err, 'Could not log in. Try again.'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function resendVerification() {
    if (!unverifiedEmail) return
    setResendBusy(true)
    setResendMessage('')
    setResendDevLink('')
    try {
      const res = await api<{ message: string; devTokens?: Array<{ token: string }> }>(
        '/api/auth/resend-verification',
        { method: 'POST', body: { email: unverifiedEmail } },
      )
      setResendMessage(res.message || 'If that account needs verification, a new link has been sent.')
      const devToken = res.devTokens?.[0]?.token
      if (devToken) setResendDevLink(`/verify-email?token=${encodeURIComponent(devToken)}`)
    } catch (err) {
      setResendMessage(errorMessage(err, 'Could not send the verification email.'))
    } finally {
      setResendBusy(false)
    }
  }

  async function requestReset() {
    const email = identity.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter your registered email address, then select Forgot password.')
      return
    }
    try {
      const res = await api<{ message: string; devTokens?: Array<{ token: string }> }>(
        '/api/auth/forgot-password',
        { method: 'POST', body: { email } },
      )
      setError('')
      const devToken = res.devTokens?.[0]?.token
      setResetLink(devToken ? `/reset-password?token=${encodeURIComponent(devToken)}` : '')
      setForgot(true)
    } catch (err) {
      setError(errorMessage(err, 'Could not send the reset request.'))
    }
  }

  return (
    <AuthLayout>
      <div className="mb-[21px]">
        <span className="text-[10px] font-[760] tracking-[0.13em] text-eyebrow uppercase">
          {t('auth.loginEyebrow')}
        </span>
        <h1 className="mt-2 mb-1.5 font-serif text-[34px] font-medium tracking-[-0.035em] text-ink max-md:text-[31px]">
          {t('auth.loginTitle')}
        </h1>
        <p className="m-0 text-[11px] leading-[1.7] text-muted">{t('auth.loginText')}</p>
      </div>
      {forgot ? (
        <>
          <SuccessState
            title={t('auth.resetDemo')}
            text={t('auth.resetText')}
            close={() => setForgot(false)}
          />
          {resetLink && (
            <p className="mt-3 mb-0 text-center text-[11px]">
              <Link to={resetLink} className="font-bold text-link">
                Open reset link (development only)
              </Link>
            </p>
          )}
        </>
      ) : (
        <form className="flex flex-col gap-[13px]" onSubmit={submit}>
          <Field
            label={t('auth.emailOrPhone')}
            name="identity"
            placeholder="you@example.com or +880 1XXX..."
            value={identity}
            onChange={(e) => setIdentity(e.target.value)}
            autoComplete="username"
            required
          />
          <PasswordField />
          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-[5px] text-[10px] text-muted">
              <input type="checkbox" name="remember" className="accent-eyebrow" />{' '}
              {t('auth.remember')}
            </label>
            <button
              type="button"
              className="inline-flex items-center gap-[7px] border-0 bg-transparent p-0 text-[12px] font-[680] text-link hover:text-link-hover"
              onClick={requestReset}
            >
              {t('auth.forgot')}
            </button>
          </div>
          <p className="-mt-1 min-h-0 text-[10px] text-danger">{error}</p>
          {unverifiedEmail && (
            <div className="rounded-[3px] border border-line bg-surface-tint-soft p-2.5 text-[10px] text-muted">
              <p className="m-0">{resendMessage || 'We can send a new verification link to your email.'}</p>
              {resendDevLink && (
                <Link to={resendDevLink} className="mt-1 block font-bold text-link">
                  Open verification link (development only)
                </Link>
              )}
              <button
                type="button"
                className="mt-1.5 border-0 bg-transparent p-0 text-[10px] font-[680] text-link"
                disabled={resendBusy}
                onClick={() => void resendVerification()}
              >
                {resendBusy ? 'Sending…' : 'Resend verification email'}
              </button>
            </div>
          )}
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Logging in…' : t('common.login')} <ArrowRight size={16} />
          </Button>
          <p className="mt-0.5 mb-0 text-center text-[10px] text-muted">
            {t('auth.newHere')}{' '}
            <Link to="/register" className="font-bold text-link">
              {t('auth.createDemo')}
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  )
}
