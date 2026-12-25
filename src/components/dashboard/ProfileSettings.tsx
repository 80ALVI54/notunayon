import { useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import { errorMessage } from '../../api.ts'
import { useApp } from '../../context/useApp.ts'
import type { UserRole } from '../../types/index.ts'
import Button from '../ui/Button.tsx'
import { Field } from '../ui/FormFields.tsx'
import InlineNotice from '../ui/InlineNotice.tsx'
import DashPageHeader from './DashPageHeader.tsx'

export default function ProfileSettings({ type }: { type: UserRole }) {
  const { user, updateProfile } = useApp()
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const account = user

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setSubmitting(true)
    setError('')
    setSaved(false)
    try {
      await updateProfile({
        name: data.get('name')?.toString().trim() || account?.name || '',
        business: data.get('business')?.toString().trim() || '',
        phone: data.get('phone')?.toString().trim() || '',
        location: data.get('location')?.toString().trim() || '',
        businessType: data.get('businessType')?.toString().trim() || '',
      })
      setSaved(true)
    } catch (err) {
      setError(errorMessage(err, 'Could not update your profile.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <DashPageHeader
        eyebrow={`${type} workspace`}
        title="Profile settings"
        text="Keep your marketplace account details up to date."
      />
      {saved ? <InlineNotice text="Profile updated successfully." /> : null}
      {error ? <p className="mb-3 text-[10px] text-danger">{error}</p> : null}
      <form
        className="flex max-w-[850px] min-w-0 flex-col gap-[13px] rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]"
        onSubmit={submit}
      >
        <div className="mb-[15px] flex items-start justify-between gap-2.5">
          <div>
            <h2 className="m-0 mb-[3px] text-[13px] font-bold tracking-[-0.02em] text-ink">
              Basic information
            </h2>
            <p className="m-0 text-[9px] leading-[1.7] text-muted">Account profile</p>
          </div>
          <span className="inline-flex items-center gap-[5px] rounded-[2px] bg-surface-tint px-[7px] py-[5px] text-[8px] font-[760] tracking-[0.06em] text-chip-text">
            {(account?.status || 'active').toUpperCase()}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 max-md:gap-[9px] max-[420px]:grid-cols-1">
          <Field label="Full name" name="name" defaultValue={account?.name || ''} required />
          <Field
            label="Business name"
            name="business"
            placeholder="Business or farm name"
            defaultValue={account?.business || ''}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 max-md:gap-[9px] max-[420px]:grid-cols-1">
          <Field
            label="Email"
            name="email"
            type="email"
            placeholder="you@example.com"
            defaultValue={account?.email || ''}
          />
          <Field
            label="Phone"
            name="phone"
            placeholder="+880 1XXX-XXXXXX"
            defaultValue={account?.phone || ''}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 max-md:gap-[9px] max-[420px]:grid-cols-1">
          <Field
            label="Location"
            name="location"
            placeholder="District, Bangladesh"
            defaultValue={account?.location || ''}
          />
          <Field
            label={type === 'seller' ? 'Business type' : 'Industry'}
            name="businessType"
            placeholder="Choose your business type"
            defaultValue={account?.industry || ''}
          />
        </div>
        <p className="m-0 text-[9px] leading-[1.5] text-subtle">
          Email addresses cannot be changed here. Contact support if you need to move your account
          to a different email.
        </p>
        <Button type="submit" className="self-start" disabled={submitting}>
          <Check size={16} /> {submitting ? 'Saving…' : 'Save changes'}
        </Button>
      </form>
    </>
  )
}
