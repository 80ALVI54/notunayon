import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, errorMessage } from '../api.ts'
import AuthLayout from '../components/block/AuthLayout.tsx'
import Button from '../components/ui/Button.tsx'
import { Field } from '../components/ui/FormFields.tsx'
import SuccessState from '../components/ui/SuccessState.tsx'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const password = data.get('password')?.toString() || ''
    const confirm = data.get('confirm')?.toString() || ''
    if (!token) {
      setError('This reset link is missing a token. Request a new link from the login page.')
      return
    }
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await api('/api/auth/reset-password', { method: 'POST', body: { token, password } })
      setDone(true)
    } catch (err) {
      setError(errorMessage(err, 'Could not reset the password.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <div className="mb-[21px]">
        <span className="text-[10px] font-[760] tracking-[0.13em] text-eyebrow uppercase">Password reset</span>
        <h1 className="mt-2 mb-1.5 font-serif text-[34px] font-medium tracking-[-0.035em] text-ink max-md:text-[31px]">
          Choose a new password.
        </h1>
      </div>
      {done ? (
        <SuccessState
          title="Password updated"
          text="Your password was changed and every old session was signed out."
          close={() => {
            window.location.href = '/login'
          }}
        />
      ) : (
        <form className="flex flex-col gap-[13px]" onSubmit={submit}>
          <Field label="New password" name="password" type="password" autoComplete="new-password" required />
          <Field label="Confirm new password" name="confirm" type="password" autoComplete="new-password" required />
          <p className="m-0 text-[9px] text-muted">Use at least 8 characters with letters and numbers.</p>
          <p className="-mt-1 min-h-0 text-[10px] text-danger">{error}</p>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : 'Update password'}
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
