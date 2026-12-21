import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { api, errorMessage } from '../api.ts'
import { useApp } from '../context/useApp.ts'
import AuthLayout from '../components/block/AuthLayout.tsx'
import Button from '../components/ui/Button.tsx'
import { Field } from '../components/ui/FormFields.tsx'

export default function VerifyEmail() {
  const { user, refreshUser } = useApp()
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [status, setStatus] = useState<'idle' | 'working' | 'done' | 'error'>(token ? 'working' : 'idle')
  const [message, setMessage] = useState('')
  const [devLink, setDevLink] = useState('')
  const [email, setEmail] = useState(user?.email || '')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!token) return
    let active = true
    api<{ message: string }>('/api/auth/verify-email', { method: 'POST', body: { token } })
      .then(async (res) => {
        if (!active) return
        setStatus('done')
        setMessage(res.message || 'Email verified.')
        await refreshUser()
      })
      .catch((err) => {
        if (!active) return
        setStatus('error')
        setMessage(errorMessage(err, 'This verification link is invalid or has expired.'))
      })
    return () => {
      active = false
    }
  }, [token, refreshUser])

  async function resend(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!email.trim()) {
      setMessage('Enter your account email first.')
      return
    }
    setSending(true)
    setMessage('')
    setDevLink('')
    try {
      const res = await api<{ message: string; devTokens?: Array<{ token: string }> }>(
        '/api/auth/resend-verification',
        { method: 'POST', body: { email: email.trim() } },
      )
      setMessage(res.message || 'If that account needs verification, a new link has been sent.')
      const devToken = res.devTokens?.[0]?.token
      if (devToken) setDevLink(`/verify-email?token=${encodeURIComponent(devToken)}`)
    } catch (err) {
      setMessage(errorMessage(err, 'Could not send the verification email.'))
    } finally {
      setSending(false)
    }
  }

  return (
    <AuthLayout>
      <div className="mb-[21px]">
        <span className="text-[10px] font-[760] tracking-[0.13em] text-eyebrow uppercase">Email verification</span>
        <h1 className="mt-2 mb-1.5 font-serif text-[34px] font-medium tracking-[-0.035em] text-ink max-md:text-[31px]">
          Verify your email.
        </h1>
        <p className="m-0 text-[11px] leading-[1.7] text-muted">
          We send a verification link to your email address. Open that link to confirm your account.
        </p>
      </div>
      {token && (
        <p className={`mb-3 text-[11px] ${status === 'error' ? 'text-danger' : 'text-ink-soft'}`} role="status">
          {status === 'working' ? 'Checking your link…' : message}
        </p>
      )}
      {status === 'done' && (
        <Link to={user ? '/buyer-dashboard' : '/login'} className="inline-flex items-center gap-2 text-[12px] font-bold text-link">
          <MailCheck size={16} /> Continue to Notunayon
        </Link>
      )}
      {status !== 'done' && (
        <form className="flex flex-col gap-[13px]" onSubmit={resend}>
          <Field
            label="Account email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
          {!token && message && (
            <p className="m-0 text-[10px] text-ink-soft" role="status">
              {message}
            </p>
          )}
          {devLink && (
            <Link to={devLink} className="text-[11px] font-bold text-link">
              Open verification link (development only)
            </Link>
          )}
          <Button type="submit" disabled={sending}>
            {sending ? 'Sending…' : 'Send verification link'}
          </Button>
          <p className="mt-0.5 mb-0 text-center text-[10px] text-muted">
            <Link to="/login" className="font-bold text-link">
              Back to login
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  )
}
