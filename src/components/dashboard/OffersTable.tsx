import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, HandCoins, RotateCcw, X } from 'lucide-react'
import { errorMessage } from '../../api.ts'
import { useApp } from '../../context/useApp.ts'
import type { Offer, OfferStatus } from '../../types/index.ts'
import { marketplaceLabel } from '../../utils/marketplace.ts'
import Button from '../ui/Button.tsx'
import EmptyState from '../ui/EmptyState.tsx'
import InlineNotice from '../ui/InlineNotice.tsx'
import { Field } from '../ui/FormFields.tsx'
import Modal from '../ui/Modal.tsx'

interface OffersTableProps {
  rows: Offer[]
  seller?: boolean
  compact?: boolean
}

const statusClasses: Record<OfferStatus, string> = {
  Accepted: 'text-chip-text bg-surface-tint',
  Rejected: 'text-danger bg-danger-soft',
  Countered: 'text-info bg-info-soft',
  Pending: 'text-pending bg-surface-warm',
  Withdrawn: 'text-muted bg-surface-tint',
}

export default function OffersTable({ rows, seller = false, compact = false }: OffersTableProps) {
  const { t } = useTranslation()
  const { offerAction } = useApp()
  const [note, setNote] = useState('')
  const [busyId, setBusyId] = useState('')
  const [counterTarget, setCounterTarget] = useState<Offer | null>(null)

  async function act(
    offerId: string,
    action: 'accept' | 'reject' | 'counter' | 'withdraw',
    payload?: { price?: number; message?: string },
  ) {
    setBusyId(offerId)
    setNote('')
    try {
      await offerAction(offerId, action, payload)
      setNote(
        action === 'accept'
          ? 'Offer accepted and an order was created.'
          : action === 'reject'
            ? 'Offer rejected.'
            : action === 'counter'
              ? 'Counteroffer sent to the buyer.'
              : 'Offer withdrawn.',
      )
    } catch (err) {
      setNote(errorMessage(err, 'Could not update the offer.'))
    } finally {
      setBusyId('')
    }
  }

  async function submitCounter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!counterTarget) return
    const data = new FormData(e.currentTarget)
    const price = Number(data.get('price'))
    if (!price || price <= 0) {
      setNote('Enter a valid counter price.')
      return
    }
    const targetId = counterTarget.id
    setCounterTarget(null)
    await act(targetId, 'counter', {
      price,
      message: data.get('message')?.toString().trim() || '',
    })
  }

  if (!rows.length) {
    return (
      <EmptyState
        icon={<HandCoins />}
        title="No offers yet"
        text="Offers submitted through the marketplace will appear here."
      />
    )
  }

  return (
    <div
      className={`overflow-hidden rounded-[3px] border border-line bg-surface ${
        compact ? 'max-h-[330px] overflow-auto' : ''
      }`}
    >
      <div className="w-full overflow-x-auto">
        <table className={`w-full border-collapse text-left ${compact ? 'min-w-[550px]' : 'min-w-[670px]'}`}>
          <thead>
            <tr>
              {[seller ? 'Buyer' : 'Offer ID', 'Material', 'Price', 'Quantity', 'Date', 'Status / actions'].map(
                (head) => (
                  <th
                    key={head}
                    className={`bg-surface-subtle text-[8px] font-bold tracking-[0.04em] whitespace-nowrap text-muted uppercase ${
                      compact ? 'px-2 py-[9px]' : 'px-3 py-2.5'
                    }`}
                  >
                    {head}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((offer) => (
              <tr key={offer.id}>
                <td
                  className={`border-t border-line-soft align-middle text-[9px] font-[650] text-ink-soft ${
                    compact ? 'px-2 py-[9px]' : 'px-3 py-[11px]'
                  }`}
                >
                  {seller ? offer.buyer : offer.id}
                  <small
                    className={`mt-1 block truncate text-[8px] font-normal text-subtle ${
                      compact ? 'max-w-[170px]' : 'max-w-[225px]'
                    }`}
                  >
                    {offer.message}
                  </small>
                </td>
                <td
                  className={`border-t border-line-soft align-middle text-[9px] text-muted ${
                    compact ? 'px-2 py-[9px]' : 'px-3 py-[11px]'
                  }`}
                >
                  {marketplaceLabel(t, offer.listing_name || offer.material, { id: offer.listing_id })}
                </td>
                <td
                  className={`border-t border-line-soft align-middle text-[9px] text-muted ${
                    compact ? 'px-2 py-[9px]' : 'px-3 py-[11px]'
                  }`}
                >
                  ৳{offer.price} / kg
                  {offer.status === 'Countered' && offer.counter_price ? (
                    <small className="mt-1 block text-[8px] text-info">
                      Counter: ৳{offer.counter_price} / kg
                    </small>
                  ) : null}
                </td>
                <td
                  className={`border-t border-line-soft align-middle text-[9px] text-muted ${
                    compact ? 'px-2 py-[9px]' : 'px-3 py-[11px]'
                  }`}
                >
                  {offer.quantity}
                </td>
                <td
                  className={`border-t border-line-soft align-middle text-[9px] text-muted ${
                    compact ? 'px-2 py-[9px]' : 'px-3 py-[11px]'
                  }`}
                >
                  {offer.date}
                </td>
                <td
                  className={`border-t border-line-soft align-middle text-[9px] text-muted ${
                    compact ? 'px-2 py-[9px]' : 'px-3 py-[11px]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex rounded-[2px] px-1.5 py-1 text-[8px] whitespace-nowrap ${
                        statusClasses[offer.status]
                      }`}
                    >
                      {offer.status}
                    </span>
                    {!compact && seller && offer.status === 'Pending' && (
                      <div className="flex gap-1">
                        <button
                          title="Accept offer"
                          disabled={busyId === offer.id}
                          className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                          onClick={() => act(offer.id, 'accept')}
                        >
                          <Check size={14} />
                        </button>
                        <button
                          title="Reject offer"
                          disabled={busyId === offer.id}
                          className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                          onClick={() => act(offer.id, 'reject')}
                        >
                          <X size={14} />
                        </button>
                        <button
                          title="Send counteroffer"
                          disabled={busyId === offer.id}
                          className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                          onClick={() => setCounterTarget(offer)}
                        >
                          <RotateCcw size={14} />
                        </button>
                      </div>
                    )}
                    {!compact && !seller && offer.status === 'Pending' && (
                      <button
                        title="Withdraw offer"
                        disabled={busyId === offer.id}
                        className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                        onClick={() => act(offer.id, 'withdraw')}
                      >
                        <X size={14} />
                      </button>
                    )}
                    {!compact && !seller && offer.status === 'Countered' && (
                      <div className="flex gap-1">
                        <button
                          title="Accept counteroffer"
                          disabled={busyId === offer.id}
                          className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                          onClick={() => act(offer.id, 'accept')}
                        >
                          <Check size={14} />
                        </button>
                        <button
                          title="Decline counteroffer"
                          disabled={busyId === offer.id}
                          className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                          onClick={() => act(offer.id, 'reject')}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                  {offer.status === 'Countered' && offer.counter_message ? (
                    <small className="mt-1 block max-w-[200px] truncate text-[8px] text-info">
                      “{offer.counter_message}”
                    </small>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <InlineNotice text={note} />}
      {counterTarget && (
        <Modal title={`Counteroffer for ${counterTarget.material}`} close={() => setCounterTarget(null)}>
          <form className="flex flex-col gap-[13px]" onSubmit={submitCounter}>
            <p className="m-0 text-[9px] leading-[1.6] text-subtle">
              Buyer offered ৳{counterTarget.price}/kg for {counterTarget.quantity}. Send your price
              per kg and an optional message.
            </p>
            <Field
              label="Counter price (৳ / kg)"
              name="price"
              type="number"
              min={0.01}
              step={0.01}
              defaultValue={counterTarget.price}
              required
            />
            <Field
              label="Message to buyer"
              name="message"
              as="textarea"
              placeholder="Explain your counter price"
            />
            <div className="mt-[3px] flex justify-end gap-2">
              <Button variant="outline-dark" type="button" onClick={() => setCounterTarget(null)}>
                Cancel
              </Button>
              <Button type="submit">Send counteroffer</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
