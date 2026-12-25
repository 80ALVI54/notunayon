import { useEffect, useState, type FormEvent } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  Check,
  CircleHelp,
  ClipboardList,
  Eye,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  UserRound,
  Users,
  Wheat,
  X,
} from 'lucide-react'
import { api, errorMessage } from '../api.ts'
import { useApp } from '../context/useApp.ts'
import type { AdminStats, BuyerRequest, Category, Listing, TransactionRecord, User } from '../types/index.ts'
import { formatPrice } from '../utils.ts'
import { marketplaceLabel } from '../utils/marketplace.ts'
import RequestCard from '../components/block/RequestCard.tsx'
import DashboardLayout from '../components/dashboard/DashboardLayout.tsx'
import DashPageHeader from '../components/dashboard/DashPageHeader.tsx'
import TransactionsTable from '../components/dashboard/TransactionsTable.tsx'
import Button from '../components/ui/Button.tsx'
import EmptyState from '../components/ui/EmptyState.tsx'
import { Field } from '../components/ui/FormFields.tsx'
import InlineNotice from '../components/ui/InlineNotice.tsx'
import MiniChart from '../components/ui/MiniChart.tsx'
import Modal from '../components/ui/Modal.tsx'
import StatCard from '../components/ui/StatCard.tsx'

const roleLabel = (role: string) => (role === 'buyer' ? 'Buyer' : role === 'seller' ? 'Seller' : 'Admin')
const statusLabel = (status: string) =>
  status === 'approved'
    ? 'Approved'
    : status === 'active'
      ? 'Active'
      : status === 'pending'
        ? 'Pending review'
        : status === 'rejected'
          ? 'Declined'
          : 'Suspended'

function AdminOverview() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api<AdminStats>('/api/admin/stats')
      .then(setStats)
      .catch((err) => setError(errorMessage(err, 'Could not load dashboard statistics.')))
  }, [])

  return (
    <>
      <DashPageHeader
        eyebrow="Admin overview"
        title="Marketplace at a glance."
        text="Overview of registered users, active listings, and exchange activity."
      />
      {error && <p className="mb-3 text-[10px] text-danger">{error}</p>}
      <div className="mb-4 grid grid-cols-4 gap-3 max-md:mb-2.5 max-md:grid-cols-2 max-md:gap-2">
        <StatCard icon={<Users />} label="Total users" value={stats ? stats.totalUsers : '…'} trend="Registered accounts" />
        <StatCard icon={<ShoppingBag />} label="Buyers" value={stats ? stats.buyers : '…'} trend="Registered buyers" />
        <StatCard icon={<Wheat />} label="Sellers" value={stats ? stats.sellers : '…'} trend="Registered producers" />
        <StatCard icon={<Package />} label="Active listings" value={stats ? stats.activeListings : '…'} trend="Live supply" />
        <StatCard
          icon={<ShieldCheck />}
          label="Pending verifications"
          value={stats ? stats.pendingVerifications : '…'}
          trend="Needs review"
        />
        <StatCard icon={<ClipboardList />} label="Transactions" value={stats ? stats.transactions : '…'} trend="Recorded orders" />
        <StatCard icon={<CircleHelp />} label="Open reports" value={stats ? stats.openReports : '…'} trend="Moderation queue" />
        <StatCard
          icon={<ShoppingBag />}
          label="Completed value"
          value={stats ? `৳${Math.round(stats.completedRevenue).toLocaleString('en-US')}` : '…'}
          trend="Completed orders"
        />
      </div>
      <div className="mt-3.5 grid grid-cols-2 gap-3.5 max-md:mt-[9px] max-md:grid-cols-1 max-md:gap-[9px]">
        <div className="min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
          <div className="mb-[15px] flex items-start justify-between gap-2.5">
            <div>
              <h2 className="m-0 mb-[3px] text-[13px] font-bold tracking-[-0.02em] text-ink">Recent profiles</h2>
              <p className="m-0 text-[9px] leading-[1.7] text-muted">Latest buyer and seller accounts</p>
            </div>
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1 text-[9px] font-[650] whitespace-nowrap text-link"
            >
              View users <ArrowRight size={15} />
            </Link>
          </div>
          <div className="grid">
            {(stats?.recentUsers ?? []).map((item) => (
              <div key={item.id} className="flex items-center gap-2 border-b border-line-soft py-[9px]">
                <i className="grid h-[29px] w-[29px] place-items-center rounded-full bg-surface-tint text-eyebrow">
                  <UserRound size={17} />
                </i>
                <span className="flex-1">
                  <b className="block text-[8px] text-ink-soft">{item.business || item.name}</b>
                  <small className="mt-[3px] block text-[7px] text-muted">
                    {roleLabel(item.role)} · {item.location || 'Bangladesh'}
                  </small>
                </span>
                <span className="inline-flex rounded-[2px] bg-surface-warm px-1.5 py-1 text-[8px] whitespace-nowrap text-pending">
                  {statusLabel(item.status)}
                </span>
              </div>
            ))}
            {stats && stats.recentUsers.length === 0 && (
              <p className="m-0 py-4 text-[9px] text-muted">No accounts yet.</p>
            )}
          </div>
        </div>
        <div className="min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
          <div className="mb-[15px] flex items-start justify-between gap-2.5">
            <div>
              <h2 className="m-0 mb-[3px] text-[13px] font-bold tracking-[-0.02em] text-ink">Listing activity</h2>
              <p className="m-0 text-[9px] leading-[1.7] text-muted">New listings in the last 7 days</p>
            </div>
          </div>
          <MiniChart values={stats?.weekly} />
          <div className="flex justify-between border-t border-line-soft pt-2.5 text-[9px] text-muted">
            <span>Active listings</span>
            <b className="text-ink-soft">{stats ? stats.activeListings : '…'}</b>
          </div>
        </div>
      </div>
    </>
  )
}

function AdminUsers({ title, verification = false }: { title: string; verification?: boolean }) {
  const [users, setUsers] = useState<User[]>([])
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [viewUser, setViewUser] = useState<User | null>(null)

  async function load() {
    try {
      const data = await api<{ items: User[] }>(
        verification ? '/api/admin/users?role=seller&status=pending' : '/api/admin/users',
      )
      setUsers(data.items)
      setError('')
    } catch (err) {
      setError(errorMessage(err, 'Could not load users.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    api<{ items: User[] }>(
      verification ? '/api/admin/users?role=seller&status=pending' : '/api/admin/users',
    )
      .then((data) => {
        if (!active) return
        setUsers(data.items)
        setError('')
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Could not load users.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [verification])

  async function changeStatus(user: User, status: 'approved' | 'rejected' | 'suspended' | 'active') {
    setBusyId(user.id)
    setMessage('')
    setError('')
    try {
      const res = await api<{ message: string }>(`/api/admin/users/${user.id}/status`, {
        method: 'PATCH',
        body: { status },
      })
      setMessage(res.message || `${user.business || user.name} updated.`)
      await load()
    } catch (err) {
      setError(errorMessage(err, 'Could not update the user.'))
    } finally {
      setBusyId(null)
    }
  }

  const visible = users.filter((item) =>
    `${item.name} ${item.business} ${item.email} ${item.phone} ${item.location}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  )

  return (
    <>
      <DashPageHeader
        eyebrow="Admin workspace"
        title={title}
        text={
          verification
            ? 'Review pending seller businesses and approve or decline their profiles.'
            : 'Review registered marketplace profiles and manage account status.'
        }
      />
      {error && <p className="mb-3 text-[10px] text-danger">{error}</p>}
      <div className="overflow-hidden rounded-[3px] border border-line bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-line-soft px-3.5 py-3 max-md:flex-col max-md:items-start">
          <b className="text-[10px] text-ink-soft">
            {visible.length} {verification ? 'pending sellers' : 'accounts'}
          </b>
          <div className="relative flex w-[220px] flex-none items-center max-md:w-full">
            <input
              placeholder="Search users"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-8 w-full rounded-[3px] border border-input-border bg-input px-2.5 text-[9px] text-ink outline-none"
            />
          </div>
        </div>
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[670px] border-collapse text-left">
            <thead>
              <tr>
                {['Business / user', 'Account type', 'Location', 'Status', 'Actions'].map((head) => (
                  <th
                    key={head}
                    className="bg-surface-subtle px-3 py-2.5 text-[8px] font-bold tracking-[0.04em] whitespace-nowrap text-muted uppercase"
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => (
                <tr key={item.id}>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] font-[650] text-ink-soft">
                    {item.business || item.name}
                    <small className="mt-1 block max-w-[225px] truncate text-[8px] font-normal text-subtle">
                      Account #{item.id} · {item.email}
                    </small>
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {roleLabel(item.role)}
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {item.location || '—'}
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    <span className="inline-flex rounded-[2px] bg-surface-warm px-1.5 py-1 text-[8px] whitespace-nowrap text-pending">
                      {statusLabel(item.status)}
                    </span>
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    <div className="flex gap-1">
                      {['pending', 'suspended', 'rejected'].includes(item.status) && (
                        <button
                          title={item.status === 'pending' ? 'Approve profile' : 'Reactivate account'}
                          disabled={busyId === item.id}
                          className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                          onClick={() =>
                            void changeStatus(item, item.role === 'seller' ? 'approved' : 'active')
                          }
                        >
                          <Check size={15} />
                        </button>
                      )}
                      {['pending', 'approved', 'active'].includes(item.status) && (
                        <button
                          title={item.status === 'pending' ? 'Reject profile' : 'Suspend account'}
                          disabled={busyId === item.id}
                          className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                          onClick={() => void changeStatus(item, item.status === 'pending' ? 'rejected' : 'suspended')}
                        >
                          <X size={15} />
                        </button>
                      )}
                      <button
                        title="View profile"
                        className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link"
                        onClick={() => setViewUser(item)}
                      >
                        <Eye size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && visible.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-[10px] text-muted">
                    {verification ? 'No sellers are waiting for verification.' : 'No users found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {message && <InlineNotice text={message} />}
      </div>
      {viewUser && (
        <Modal title={viewUser.business || viewUser.name} close={() => setViewUser(null)}>
          <div className="grid gap-2 text-[10px] text-muted">
            <p className="m-0">
              <b className="text-ink-soft">Contact person:</b> {viewUser.name}
            </p>
            <p className="m-0">
              <b className="text-ink-soft">Email:</b> {viewUser.email}
            </p>
            <p className="m-0">
              <b className="text-ink-soft">Phone:</b> {viewUser.phone}
            </p>
            <p className="m-0">
              <b className="text-ink-soft">Location:</b> {viewUser.location || '—'}
            </p>
            <p className="m-0">
              <b className="text-ink-soft">Industry:</b> {viewUser.industry || '—'}
            </p>
            <p className="m-0">
              <b className="text-ink-soft">Materials:</b> {viewUser.materials || '—'}
            </p>
            <p className="m-0">
              <b className="text-ink-soft">Role:</b> {roleLabel(viewUser.role)} ·{' '}
              {statusLabel(viewUser.status)} · Email {viewUser.email_verified ? 'verified' : 'not verified'}
            </p>
          </div>
        </Modal>
      )}
    </>
  )
}

function AdminListings() {
  const { t } = useTranslation()
  const [listings, setListings] = useState<Listing[]>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')

  async function load() {
    try {
      const data = await api<{ items: Listing[] }>('/api/admin/listings')
      setListings(data.items)
      setError('')
    } catch (err) {
      setError(errorMessage(err, 'Could not load listings.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    api<{ items: Listing[] }>('/api/admin/listings')
      .then((data) => {
        if (!active) return
        setListings(data.items)
        setError('')
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Could not load listings.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function setStatus(item: Listing, status: 'active' | 'removed') {
    setBusyId(item.id)
    setMessage('')
    setError('')
    try {
      const res = await api<{ message: string }>(`/api/admin/listings/${encodeURIComponent(item.id)}/status`, {
        method: 'PATCH',
        body: { status },
      })
      setMessage(`${marketplaceLabel(t, item.name, { id: item.id })} ${status === 'removed' ? 'removed' : 'restored'}.`)
      if (res.message) await load()
    } catch (err) {
      setError(errorMessage(err, 'Could not update the listing.'))
    } finally {
      setBusyId('')
    }
  }

  return (
    <>
      <DashPageHeader
        eyebrow="Admin workspace"
        title="Marketplace listings"
        text="Review published material listings or remove items as needed."
      />
      {error && <p className="mb-3 text-[10px] text-danger">{error}</p>}
      <div className="overflow-hidden rounded-[3px] border border-line bg-surface">
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[670px] border-collapse text-left">
            <thead>
              <tr>
                {['Material', 'Seller', 'Location', 'Quantity', 'Price', 'Actions'].map((head) => (
                  <th
                    key={head}
                    className="bg-surface-subtle px-3 py-2.5 text-[8px] font-bold tracking-[0.04em] whitespace-nowrap text-muted uppercase"
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {listings.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="border-t border-line-soft px-3 py-9 text-center text-[10px] text-muted"
                  >
                    No marketplace listings to review.
                  </td>
                </tr>
              )}
              {listings.map((item) => (
                <tr key={item.id}>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    <Link
                      className="font-[650] text-ink-soft hover:text-link"
                      to={`/marketplace/${item.id}`}
                    >
                      {marketplaceLabel(t, item.name, { id: item.id })}
                    </Link>
                    <small className="mt-1 block text-[8px] text-subtle">
                      {item.status === 'removed' ? 'Removed' : item.paused ? 'Paused' : 'Active'}
                    </small>
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {item.seller}
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {item.location}
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {item.quantity} {item.quantityUnit}
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {formatPrice(item.price, item.unit)}
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    <div className="flex gap-1">
                      <Link
                        className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link"
                        to={`/marketplace/${item.id}`}
                        title="View listing"
                      >
                        <Eye size={15} />
                      </Link>
                      {item.status === 'removed' ? (
                        <button
                          title="Restore listing"
                          disabled={busyId === item.id}
                          className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                          onClick={() => void setStatus(item, 'active')}
                        >
                          <RotateCcw size={15} />
                        </button>
                      ) : (
                        <button
                          title="Remove listing"
                          disabled={busyId === item.id}
                          className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                          onClick={() => void setStatus(item, 'removed')}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && listings.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-[10px] text-muted">
                    No listings found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {message && <InlineNotice text={message} />}
      </div>
    </>
  )
}

function AdminCategories() {
  const { t } = useTranslation()
  const [categories, setCategories] = useState<Category[]>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    try {
      const data = await api<{ items: Category[] }>('/api/admin/categories')
      setCategories(data.items)
    } catch (err) {
      setError(errorMessage(err, 'Could not load categories.'))
    }
  }

  useEffect(() => {
    let active = true
    api<{ items: Category[] }>('/api/admin/categories')
      .then((data) => {
        if (active) setCategories(data.items)
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Could not load categories.'))
      })
    return () => {
      active = false
    }
  }, [])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!editing) return
    const data = new FormData(e.currentTarget)
    const body = {
      name: data.get('name')?.toString().trim() || '',
      label_bn: data.get('label_bn')?.toString().trim() || '',
    }
    if (!body.name) {
      setError('Category name is required.')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (editing === 'new') {
        await api('/api/admin/categories', { method: 'POST', body })
        setMessage(`${body.name} created.`)
      } else {
        await api(`/api/admin/categories/${editing.id}`, { method: 'PUT', body })
        setMessage(`${body.name} updated.`)
      }
      setEditing(null)
      await load()
    } catch (err) {
      setError(errorMessage(err, 'Could not save the category.'))
    } finally {
      setBusy(false)
    }
  }

  async function remove(category: Category) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await api(`/api/admin/categories/${category.id}`, { method: 'DELETE' })
      setEditing(null)
      setMessage(`${category.name} deleted.`)
      await load()
    } catch (err) {
      setError(errorMessage(err, 'Could not delete the category.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <DashPageHeader
        eyebrow="Admin workspace"
        title="Material categories"
        text="Categories used across the marketplace."
        action={
          <Button
            className="shrink-0 min-h-[39px] text-[10px]"
            onClick={() => {
              setError('')
              setEditing('new')
            }}
          >
            <Plus size={16} /> Add category
          </Button>
        }
      />
      {error && <p className="mb-3 text-[10px] text-danger">{error}</p>}
      <div className="grid grid-cols-3 gap-2.5 max-md:grid-cols-2">
        {categories.map((category, index) => (
          <div key={category.id} className="flex flex-col items-start border border-line bg-surface p-[15px]">
            <span className="text-[9px] text-eyebrow">{String(index + 1).padStart(2, '0')}</span>
            <b className="mt-[11px] mb-1 text-[10px] text-ink-soft">
              {marketplaceLabel(t, category.name, { type: 'category' })}
            </b>
            <small className="text-[8px] text-muted">
              {category.active_listing_count ?? 0} active listings
              {category.label_bn ? ` · ${category.label_bn}` : ''}
            </small>
            <button
              className="mt-3 inline-flex items-center gap-[5px] border-0 bg-surface-tint px-[7px] py-1.5 text-[8px] text-chip-text"
              onClick={() => {
                setError('')
                setEditing(category)
              }}
            >
              <Pencil size={14} /> Edit label
            </button>
          </div>
        ))}
      </div>
      {message && <InlineNotice text={message} />}
      {editing && (
        <Modal
          title={editing === 'new' ? 'Add category' : 'Edit category'}
          close={() => setEditing(null)}
        >
          <form className="flex flex-col gap-[13px]" onSubmit={submit}>
            <Field
              label="Category name"
              name="name"
              defaultValue={editing === 'new' ? '' : editing.name}
              required
            />
            <Field
              label="Bangla label (optional)"
              name="label_bn"
              placeholder="বাংলা নাম"
              defaultValue={editing === 'new' ? '' : editing.label_bn}
            />
            <div className="flex items-center justify-between gap-2">
              {editing !== 'new' ? (
                <Button
                  type="button"
                  variant="outline-dark"
                  disabled={busy}
                  onClick={() => void remove(editing)}
                >
                  <Trash2 size={14} /> Delete
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="outline-dark" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? 'Saving…' : 'Save'}
                </Button>
              </div>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}

function AdminRequests() {
  const [requests, setRequests] = useState<BuyerRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api<{ items: BuyerRequest[] }>('/api/admin/requests')
      .then((data) => setRequests(data.items))
      .catch((err) => setError(errorMessage(err, 'Could not load buyer requests.')))
      .finally(() => setLoading(false))
  }, [])

  return (
    <>
      <DashPageHeader
        eyebrow="Admin workspace"
        title="Buyer requests"
        text="Sourcing requirements posted by businesses."
      />
      {error && <p className="mb-3 text-[10px] text-danger">{error}</p>}
      {requests.map((item) => (
        <RequestCard key={item.id} request={item} />
      ))}
      {!loading && requests.length === 0 && (
        <EmptyState icon={<ClipboardList />} title="No buyer requests" text="No requests have been posted yet." />
      )}
    </>
  )
}

function AdminTransactions() {
  const [orders, setOrders] = useState<TransactionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api<{ items: TransactionRecord[] }>('/api/admin/orders?pageSize=200')
      .then((data) => {
        if (!active) return
        setOrders(data.items)
        setError('')
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Could not load orders.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <DashPageHeader
        eyebrow="Admin workspace"
        title="Transactions"
        text="Order and exchange records across the marketplace."
      />
      {error && <p className="mb-3 text-[10px] text-danger">{error}</p>}
      {loading && orders.length === 0 ? (
        <p className="text-[10px] text-muted">Loading…</p>
      ) : (
        <TransactionsTable admin rows={orders} />
      )}
    </>
  )
}

interface ReportItem {
  id: number
  listing_id: string
  listing_name: string
  reporter: string
  reason: string
  details: string
  status: string
  resolution: string
  created_at: string
}

interface ContactItem {
  id: number
  kind: string
  name: string
  email: string
  phone: string
  company: string
  subject: string
  message: string
  location: string
  material: string
  quantity: string
  service: string
  notes: string
  status: string
  created_at: string
}

function AdminReports() {
  const [reports, setReports] = useState<ReportItem[]>([])
  const [contacts, setContacts] = useState<ContactItem[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busyId, setBusyId] = useState('')

  async function load() {
    try {
      const [reportRes, contactRes] = await Promise.all([
        api<{ items: ReportItem[] }>('/api/admin/reports'),
        api<{ items: ContactItem[] }>('/api/admin/contact-messages'),
      ])
      setReports(reportRes.items)
      setContacts(contactRes.items)
      setError('')
    } catch (err) {
      setError(errorMessage(err, 'Could not load reports.'))
    }
  }

  useEffect(() => {
    let active = true
    Promise.all([
      api<{ items: ReportItem[] }>('/api/admin/reports'),
      api<{ items: ContactItem[] }>('/api/admin/contact-messages'),
    ])
      .then(([reportRes, contactRes]) => {
        if (!active) return
        setReports(reportRes.items)
        setContacts(contactRes.items)
        setError('')
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Could not load reports.'))
      })
    return () => {
      active = false
    }
  }, [])

  async function resolveReport(id: number, status: 'resolved' | 'dismissed') {
    setBusyId(`r-${id}`)
    setMessage('')
    setError('')
    try {
      await api(`/api/admin/reports/${id}`, { method: 'PATCH', body: { status } })
      setMessage(`Report #${id} ${status}.`)
      await load()
    } catch (err) {
      setError(errorMessage(err, 'Could not update the report.'))
    } finally {
      setBusyId('')
    }
  }

  async function handleContact(id: number) {
    setBusyId(`c-${id}`)
    setMessage('')
    setError('')
    try {
      await api(`/api/admin/contact-messages/${id}`, { method: 'PATCH', body: { status: 'handled' } })
      setMessage(`Message #${id} marked handled.`)
      await load()
    } catch (err) {
      setError(errorMessage(err, 'Could not update the message.'))
    } finally {
      setBusyId('')
    }
  }

  return (
    <>
      <DashPageHeader
        eyebrow="Admin workspace"
        title="Reports"
        text="Content moderation, user activity reports, and contact enquiries."
      />
      {error && <p className="mb-3 text-[10px] text-danger">{error}</p>}
      {message && <InlineNotice text={message} className="mb-3" />}
      <div className="mb-4 min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
        <h2 className="m-0 mb-3 text-[13px] font-bold text-ink">Listing reports</h2>
        {reports.length === 0 ? (
          <EmptyState icon={<CircleHelp />} title="No user reports" text="There are currently no reported listings." />
        ) : (
          <div className="grid gap-2">
            {reports.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 border-b border-line-soft py-2.5 last:border-b-0 max-md:flex-col">
                <div className="text-[10px] text-muted">
                  <b className="block text-ink-soft">
                    {item.listing_name || item.listing_id} · {item.reason}
                  </b>
                  <span className="block text-[9px]">{item.details || 'No extra details.'}</span>
                  <small className="mt-1 block text-[8px] text-subtle">
                    Reported by {item.reporter || 'a user'} · status: {item.status}
                  </small>
                </div>
                {item.status === 'open' && (
                  <div className="flex shrink-0 gap-1.5">
                    <Button
                      variant="outline-dark"
                      className="min-h-[30px] px-2 text-[8px]"
                      disabled={busyId === `r-${item.id}`}
                      onClick={() => void resolveReport(item.id, 'resolved')}
                    >
                      Mark resolved
                    </Button>
                    <Button
                      variant="outline-dark"
                      className="min-h-[30px] px-2 text-[8px]"
                      disabled={busyId === `r-${item.id}`}
                      onClick={() => void resolveReport(item.id, 'dismissed')}
                    >
                      Dismiss
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
        <h2 className="m-0 mb-3 text-[13px] font-bold text-ink">Contact & sourcing messages</h2>
        {contacts.length === 0 ? (
          <p className="m-0 py-2 text-[10px] text-muted">No messages received yet.</p>
        ) : (
          <div className="grid gap-2">
            {contacts.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 border-b border-line-soft py-2.5 last:border-b-0 max-md:flex-col">
                <div className="text-[10px] text-muted">
                  <b className="block text-ink-soft">
                    {item.kind === 'sourcing' ? 'Sourcing enquiry' : item.subject || 'Contact message'} ·{' '}
                    {item.name}
                    {item.company ? ` (${item.company})` : ''}
                  </b>
                  <span className="block text-[9px]">
                    {item.email}
                    {item.phone ? ` · ${item.phone}` : ''} · {item.status}
                  </span>
                  <span className="mt-1 block text-[9px] leading-[1.6]">
                    {item.kind === 'sourcing'
                      ? `${item.material} · ${item.quantity} · ${item.location} · ${item.service}${item.notes ? ` · ${item.notes}` : ''}`
                      : item.message}
                  </span>
                </div>
                {item.status === 'new' && (
                  <Button
                    variant="outline-dark"
                    className="min-h-[30px] shrink-0 px-2 text-[8px]"
                    disabled={busyId === `c-${item.id}`}
                    onClick={() => void handleContact(item.id)}
                  >
                    Mark handled
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
}

function AdminSettings() {
  const [requireVerification, setRequireVerification] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [logs, setLogs] = useState<Array<{ id: number; admin_name?: string; action: string; entity_type: string; entity_id: string; details: string; created_at: string }>>([])
  const [securityEvents, setSecurityEvents] = useState<Array<{ id: number; type: string; severity: string; email: string; ip: string; method: string; path: string; details: string; created_at: string }>>([])

  useEffect(() => {
    api<{ require_seller_verification: boolean }>('/api/admin/settings')
      .then((data) => setRequireVerification(data.require_seller_verification))
      .catch((err) => setError(errorMessage(err, 'Could not load settings.')))
    api<{ items: typeof logs }>('/api/admin/audit-logs')
      .then((data) => setLogs(data.items.slice(0, 12)))
      .catch(() => {})
    api<{ items: typeof securityEvents }>('/api/admin/security-events?pageSize=12')
      .then((data) => setSecurityEvents(data.items))
      .catch(() => {})
  }, [])

  async function save() {
    setSaving(true)
    setMessage('')
    setError('')
    try {
      await api('/api/admin/settings', {
        method: 'PUT',
        body: { require_seller_verification: requireVerification },
      })
      setMessage('Platform settings saved.')
      const data = await api<{ items: typeof logs }>('/api/admin/audit-logs')
      setLogs(data.items.slice(0, 12))
    } catch (err) {
      setError(errorMessage(err, 'Could not save settings.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <DashPageHeader
        eyebrow="Admin workspace"
        title="Settings"
        text="Manage platform preferences and marketplace moderation options."
      />
      {error && <p className="mb-3 text-[10px] text-danger">{error}</p>}
      {message && <InlineNotice text={message} className="mb-3" />}
      <div className="max-w-[560px] min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
        <Settings size={25} className="text-eyebrow" />
        <h3 className="mt-3 mb-[5px] text-[13px] font-semibold tracking-[-0.035em] text-ink">
          Platform configuration
        </h3>
        <p className="mb-3 text-[10px] leading-[1.7] text-muted">
          Configure business verification rules, category moderation, and notification defaults
          across the Notunayon marketplace.
        </p>
        <label className="flex items-center gap-1.5 text-[9px] text-muted">
          <input
            type="checkbox"
            checked={requireVerification}
            onChange={(e) => setRequireVerification(e.target.checked)}
            className="accent-eyebrow"
          />{' '}
          Require seller verification before publishing listings
        </label>
        <Button className="mt-4 min-h-[35px] text-[10px]" onClick={() => void save()} disabled={saving}>
          {saving ? 'Saving…' : 'Save settings'}
        </Button>
      </div>
      <div className="mt-4 max-w-[720px] min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
        <h3 className="m-0 mb-2.5 text-[12px] font-semibold tracking-[-0.03em] text-ink">
          Recent admin actions
        </h3>
        {logs.length === 0 ? (
          <p className="m-0 text-[9px] text-muted">No admin actions recorded yet.</p>
        ) : (
          <div className="grid gap-1.5">
            {logs.map((log) => (
              <div key={log.id} className="border-b border-line-soft pb-1.5 text-[9px] text-muted last:border-b-0">
                <b className="text-ink-soft">{log.action}</b> · {log.entity_type} {log.entity_id}
                {log.details ? ` · ${log.details}` : ''}
                <small className="mt-0.5 block text-[8px] text-subtle">
                  {log.admin_name || 'Admin'} · {new Date(log.created_at).toLocaleString()}
                </small>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="mt-4 max-w-[720px] min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
        <h3 className="m-0 mb-2.5 text-[12px] font-semibold tracking-[-0.03em] text-ink">
          Security log
        </h3>
        <p className="m-0 mb-2.5 text-[9px] leading-[1.7] text-muted">
          Recent sign-in, rate limit and request events. Passwords and tokens are never logged.
        </p>
        {securityEvents.length === 0 ? (
          <p className="m-0 text-[9px] text-muted">No security events recorded yet.</p>
        ) : (
          <div className="grid gap-1.5">
            {securityEvents.map((event) => (
              <div key={event.id} className="border-b border-line-soft pb-1.5 text-[9px] text-muted last:border-b-0">
                <b className={event.severity === 'critical' ? 'text-danger' : event.severity === 'warning' ? 'text-pending' : 'text-ink-soft'}>
                  {event.type}
                </b>{' '}
                · {event.method} {event.path}
                {event.email ? ` · ${event.email}` : ''}
                {event.ip ? ` · ${event.ip}` : ''}
                {event.details ? ` · ${event.details}` : ''}
                <small className="mt-0.5 block text-[8px] text-subtle">
                  {new Date(event.created_at).toLocaleString()}
                </small>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
}

function AdminAnalytics() {
  const { t } = useTranslation()
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api<AdminStats>('/api/admin/stats')
      .then(setStats)
      .catch((err) => setError(errorMessage(err, 'Could not load analytics.')))
  }, [])

  return (
    <>
      <DashPageHeader
        eyebrow="Admin workspace"
        title="Marketplace analytics"
        text="Real listing, order, and category activity across Notunayon."
      />
      {error && <p className="mb-3 text-[10px] text-danger">{error}</p>}
      <div className="mb-4 grid grid-cols-4 gap-3 max-md:mb-2.5 max-md:grid-cols-2 max-md:gap-2">
        <StatCard icon={<Package />} label="Active listings" value={stats ? stats.activeListings : '…'} trend="Live supply" />
        <StatCard icon={<ClipboardList />} label="Orders" value={stats ? stats.transactions : '…'} trend="All statuses" />
        <StatCard
          icon={<ShoppingBag />}
          label="Completed value"
          value={stats ? `৳${Math.round(stats.completedRevenue).toLocaleString('en-US')}` : '…'}
          trend="Completed orders"
        />
        <StatCard icon={<Users />} label="Registered users" value={stats ? stats.totalUsers : '…'} trend="All roles" />
      </div>
      <div className="grid grid-cols-2 gap-3.5 max-md:grid-cols-1 max-md:gap-[9px]">
        <div className="min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
          <h2 className="m-0 mb-[3px] text-[13px] font-bold tracking-[-0.02em] text-ink">New listings</h2>
          <p className="m-0 mb-2 text-[9px] leading-[1.7] text-muted">Last 7 days</p>
          <MiniChart tall values={stats?.weekly} />
        </div>
        <div className="min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
          <h2 className="m-0 mb-[3px] text-[13px] font-bold tracking-[-0.02em] text-ink">Category breakdown</h2>
          <p className="m-0 mb-3 text-[9px] leading-[1.7] text-muted">Active listings by category</p>
          <div className="grid gap-[17px] pt-2">
            {stats?.categories.length ? (
              stats.categories.map((row) => (
                <div key={row.name} className="grid grid-cols-[100px_1fr_28px] items-center gap-[7px]">
                  <span className="text-[8px] text-muted">
                    {marketplaceLabel(t, row.name, { type: 'category' })}
                  </span>
                  <div className="h-1.5 rounded-[5px] bg-surface-tint">
                    <i className="block h-full rounded-[5px] bg-eyebrow" style={{ width: `${row.percent}%` }} />
                  </div>
                  <b className="text-right text-[8px] text-ink-soft">{row.percent}%</b>
                </div>
              ))
            ) : (
              <p className="m-0 text-[9px] text-muted">{stats ? 'No active listings yet.' : 'Loading…'}</p>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

export default function AdminDashboard() {
  const { requests } = useApp()
  // Requests context is only used publicly; admin pages fetch their own data.
  void requests

  return (
    <DashboardLayout type="admin">
      <Routes>
        <Route path="users" element={<AdminUsers title="Users" />} />
        <Route path="verification" element={<AdminUsers title="Business verification" verification />} />
        <Route path="listings" element={<AdminListings />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="requests" element={<AdminRequests />} />
        <Route path="transactions" element={<AdminTransactions />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="analytics" element={<AdminAnalytics />} />
        <Route path="*" element={<AdminOverview />} />
      </Routes>
    </DashboardLayout>
  )
}
