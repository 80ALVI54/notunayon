import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../api.ts'
import { useApp } from '../../context/useApp.ts'
import type { TransactionRecord } from '../../types/index.ts'
import { marketplaceLabel } from '../../utils/marketplace.ts'
import EmptyState from '../ui/EmptyState.tsx'
import InlineNotice from '../ui/InlineNotice.tsx'

interface TransactionsTableProps {
  buyer?: boolean
  admin?: boolean
  rows?: TransactionRecord[]
}

export default function TransactionsTable({ buyer = false, admin = false, rows }: TransactionsTableProps) {
  const { t } = useTranslation()
  const { orders, updateOrderStatus } = useApp()
  const [note, setNote] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)
  const items = rows ?? orders

  function actionsFor(order: TransactionRecord): Array<[string, string]> {
    if (admin) {
      if (order.status === 'Completed' || order.status === 'Cancelled') return []
      if (order.status === 'Confirmed') return [['Start', 'In progress'], ['Complete', 'Completed'], ['Cancel', 'Cancelled']]
      return [['Complete', 'Completed'], ['Cancel', 'Cancelled']]
    }
    if (buyer) {
      if (order.status === 'Confirmed') return [['Cancel', 'Cancelled']]
      if (order.status === 'In progress') return [['Confirm received', 'Completed']]
      return []
    }
    if (order.status === 'Confirmed') return [['Start', 'In progress'], ['Cancel', 'Cancelled']]
    if (order.status === 'In progress') return [['Complete', 'Completed'], ['Cancel', 'Cancelled']]
    return []
  }

  async function changeStatus(order: TransactionRecord, status: string) {
    if (!order.db_id) return
    setBusyId(order.db_id)
    setNote('')
    try {
      await updateOrderStatus(String(order.db_id), status)
      setNote(`Order ${order.order_no || order.id} marked ${status}.`)
    } catch (err) {
      setNote(errorMessage(err, 'Could not update the order.'))
    } finally {
      setBusyId(null)
    }
  }

  if (!items.length) {
    return (
      <EmptyState
        icon={<span className="text-[18px]">৳</span>}
        title="No orders yet"
        text="Orders created from accepted offers or direct purchases will appear here."
      />
    )
  }

  return (
    <div className="overflow-hidden rounded-[3px] border border-line bg-surface">
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[670px] border-collapse text-left">
          <thead>
            <tr>
              {['Transaction ID', buyer ? 'Seller' : 'Buyer', 'Material', 'Quantity', 'Amount', 'Date', 'Status', 'Actions'].map(
                (head) => (
                  <th
                    key={head}
                    className="bg-surface-subtle px-3 py-2.5 text-[8px] font-bold tracking-[0.04em] whitespace-nowrap text-muted uppercase"
                  >
                    {head}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const actions = actionsFor(item)
              return (
                <tr key={item.id}>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] font-[650] text-ink-soft">
                    {item.order_no || item.id}
                    <small className="mt-1 block max-w-[225px] truncate text-[8px] font-normal text-subtle">
                      Order record
                    </small>
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {buyer ? item.seller || item.buyer : item.buyer}
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {marketplaceLabel(t, item.material, { id: item.listing_id || item.id })}
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {item.quantity}
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {item.amount}
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {item.date}
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    <span
                      className={`inline-flex rounded-[2px] px-1.5 py-1 text-[8px] whitespace-nowrap ${
                        item.status === 'Completed'
                          ? 'bg-surface-tint text-chip-text'
                          : item.status === 'Cancelled'
                            ? 'bg-danger-soft text-danger'
                            : 'bg-surface-warm text-pending'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {actions.length ? (
                      <div className="flex flex-wrap gap-1">
                        {actions.map(([label, status]) => (
                          <button
                            key={status}
                            disabled={busyId === item.db_id}
                            className="rounded-[2px] border border-line bg-surface-tint-soft px-1.5 py-1 text-[8px] whitespace-nowrap text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                            onClick={() => changeStatus(item, status)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[8px] text-subtle">—</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {note && <InlineNotice text={note} />}
    </div>
  )
}
