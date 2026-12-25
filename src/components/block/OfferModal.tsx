import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Send } from 'lucide-react'
import { errorMessage } from '../../api.ts'
import { useApp } from '../../context/useApp.ts'
import type { Listing } from '../../types/index.ts'
import { marketplaceLabel } from '../../utils/marketplace.ts'
import Button from '../ui/Button.tsx'
import { buttonClasses } from '../ui/buttonStyles.ts'
import { Field, SelectField } from '../ui/FormFields.tsx'
import Modal from '../ui/Modal.tsx'
import SuccessState from '../ui/SuccessState.tsx'

interface OfferModalProps {
  listing: Listing
  mode: 'offer' | 'contact'
  open: boolean
  close: () => void
}

export default function OfferModal({ listing, mode, open, close }: OfferModalProps) {
  const { t } = useTranslation()
  const { user, submitOffer, submitContactMessage } = useApp()
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!open) return null

  const pricePerKg = listing.price_per_kg ?? listing.price

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!user) {
      setError('Log in first to contact sellers and send offers.')
      return
    }
    const data = new FormData(e.currentTarget)
    const message = data.get('message')?.toString().trim() || ''
    if (mode === 'contact') {
      if (!message) {
        setError('Add a short message to continue.')
        return
      }
      setSubmitting(true)
      try {
        await submitContactMessage(listing.id, message)
        setDone(true)
        setError('')
      } catch (err) {
        setError(errorMessage(err, 'Could not send the message.'))
      } finally {
        setSubmitting(false)
      }
      return
    }
    const price = Number(data.get('price'))
    const quantity = Number(data.get('quantity'))
    if (!price || price <= 0 || !quantity || quantity <= 0) {
      setError('Enter an offer price and required quantity.')
      return
    }
    setSubmitting(true)
    try {
      await submitOffer({
        listing_id: listing.id,
        price,
        quantity,
        unit: (data.get('unit')?.toString() === 'MT' ? 'MT' : 'kg'),
        message: message || 'No message provided.',
      })
      setDone(true)
      setError('')
    } catch (err) {
      setError(errorMessage(err, 'Could not submit the offer.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={
        done
          ? mode === 'contact'
            ? 'Message sent'
            : 'Offer sent'
          : mode === 'contact'
            ? `Contact ${listing.seller}`
            : `Make an offer for ${marketplaceLabel(t, listing.name, { id: listing.id })}`
      }
      close={close}
    >
      {!user ? (
        <div className="flex flex-col items-start gap-3">
          <p className="m-0 text-[11px] leading-[1.7] text-muted">
            Log in with your buyer account to contact {listing.seller} or send an offer for this
            material.
          </p>
          <Link
            className={buttonClasses({ variant: 'solid', className: 'min-h-[35px] text-[10px]' })}
            to="/login"
          >
            Log in to continue
          </Link>
        </div>
      ) : done ? (
        <SuccessState
          title={mode === 'contact' ? 'Your message is sent.' : 'Your offer is sent.'}
          text={
            mode === 'contact'
              ? `Your enquiry has been shared with ${listing.seller}.`
              : 'Your offer has been submitted and added to your offers list.'
          }
          close={close}
        />
      ) : (
        <form className="flex flex-col gap-[13px]" onSubmit={submit}>
          <p className="text-[9px] leading-[1.5] text-subtle">
            Send your {mode === 'contact' ? 'message' : 'price offer'} directly to {listing.seller}.
          </p>
          {mode === 'contact' ? (
            <Field
              label="Message to seller"
              name="message"
              as="textarea"
              placeholder="Ask a question about this material"
              required
            />
          ) : (
            <>
              <Field
                label="Your price (৳ / kg)"
                name="price"
                type="number"
                min={0.01}
                step={0.01}
                defaultValue={pricePerKg}
                required
              />
              <div className="grid grid-cols-2 gap-3 max-md:gap-[9px] max-[420px]:grid-cols-1">
                <Field
                  label="Required quantity"
                  name="quantity"
                  type="number"
                  min={0.001}
                  step="any"
                  placeholder="e.g. 500"
                  required
                />
                <SelectField label="Unit" name="unit" options={['kg', 'MT']} />
              </div>
              <Field
                label="Message to seller"
                name="message"
                as="textarea"
                placeholder="Share your pickup or sourcing requirements"
              />
            </>
          )}
          <p className="-mt-1 min-h-0 text-[10px] text-danger">{error}</p>
          <div className="mt-[3px] flex justify-end gap-2">
            <Button variant="outline-dark" type="button" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              <Send size={16} />{' '}
              {submitting ? 'Sending…' : mode === 'contact' ? 'Send message' : 'Submit offer'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
