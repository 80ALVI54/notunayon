import { useEffect, useState } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  HandCoins,
  Package,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react'
import { api } from '../api.ts'
import { useApp } from '../context/useApp.ts'
import type { AnalyticsData, Listing } from '../types/index.ts'
import { formatPrice } from '../utils.ts'
import AnalyticsView from '../components/dashboard/AnalyticsView.tsx'
import DashboardLayout from '../components/dashboard/DashboardLayout.tsx'
import DashPageHeader from '../components/dashboard/DashPageHeader.tsx'
import ListingForm from '../components/dashboard/ListingForm.tsx'
import MessageDemo from '../components/dashboard/MessageDemo.tsx'
import OffersTable from '../components/dashboard/OffersTable.tsx'
import ProfileSettings from '../components/dashboard/ProfileSettings.tsx'
import TransactionsTable from '../components/dashboard/TransactionsTable.tsx'
import { buttonClasses } from '../components/ui/buttonStyles.ts'
import InlineNotice from '../components/ui/InlineNotice.tsx'
import MiniChart from '../components/ui/MiniChart.tsx'
import StatCard from '../components/ui/StatCard.tsx'

function SellerOverview({
  listings,
  stats,
}: {
  listings: Listing[]
  stats: AnalyticsData | null
}) {
  const { offers, orders } = useApp()
  const pendingOffers = offers.filter((item) => item.status === 'Pending').length
  const earnings = orders
    .filter((order) => order.status !== 'Cancelled')
    .reduce((sum, order) => sum + (order.total_amount || 0), 0)
  return (
    <>
      <DashPageHeader
        eyebrow="Overview"
        title="Good morning, producer."
        text="Here’s an overview of your marketplace activity."
        action={
          <Link
            className={buttonClasses({
              variant: 'solid',
              className: 'shrink-0 min-h-[39px] text-[10px] max-md:min-h-[35px]',
            })}
            to="/seller-dashboard/create-listing"
          >
            <Plus size={16} /> Add a listing
          </Link>
        }
      />
      <div className="mb-4 grid grid-cols-4 gap-3 max-md:mb-2.5 max-md:grid-cols-2 max-md:gap-2">
        <StatCard icon={<Package />} label="Total listings" value={listings.length} trend="Your supply" />
        <StatCard
          icon={<CheckCircle2 />}
          label="Active listings"
          value={listings.filter((item) => item.status === 'active' && !item.paused).length}
          trend="Live now"
        />
        <StatCard
          icon={<HandCoins />}
          label="Pending offers"
          value={pendingOffers}
          trend="Review required"
        />
        <StatCard
          icon={<Wallet />}
          label="Total order value"
          value={`৳${Math.round(earnings).toLocaleString('en-US')}`}
          trend={`${orders.filter((o) => o.status !== 'Cancelled').length} orders recorded`}
        />
      </div>
      <div className="mt-3.5 grid grid-cols-2 gap-3.5 max-md:mt-[9px] max-md:grid-cols-1 max-md:gap-[9px]">
        <section className="min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
          <div className="mb-[15px] flex items-start justify-between gap-2.5">
            <div>
              <h2 className="m-0 mb-[3px] text-[13px] font-bold tracking-[-0.02em] text-ink">
                Recent offers
              </h2>
              <p className="m-0 text-[9px] leading-[1.7] text-muted">
                Latest activity on your materials
              </p>
            </div>
            <Link
              to="/seller-dashboard/offers"
              className="inline-flex items-center gap-1 text-[9px] font-[650] whitespace-nowrap text-link"
            >
              View all <ArrowRight size={15} />
            </Link>
          </div>
          <OffersTable rows={offers.slice(0, 4)} compact seller />
        </section>
        <section className="min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
          <div className="mb-[15px] flex items-start justify-between gap-2.5">
            <div>
              <h2 className="m-0 mb-[3px] text-[13px] font-bold tracking-[-0.02em] text-ink">
                Listing performance
              </h2>
              <p className="m-0 text-[9px] leading-[1.7] text-muted">
                Views across the past seven days
              </p>
            </div>
            <span className="inline-flex items-center gap-[5px] rounded-[2px] bg-surface-tint px-[7px] py-[5px] text-[8px] font-[760] tracking-[0.06em] text-chip-text">
              LIVE
            </span>
          </div>
          <MiniChart values={stats?.weekly} />
          <div className="flex justify-between border-t border-line-soft pt-2.5 text-[9px] text-muted">
            <span>Listing views (30 days)</span>
            <b className="text-ink-soft">
              {stats ? stats.views : '…'}{' '}
              <small className="text-[8px] font-[450] text-subtle">views</small>
            </b>
          </div>
        </section>
      </div>
      <div className="mt-3.5 min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
        <div className="mb-[15px] flex items-start justify-between gap-2.5">
          <div>
            <h2 className="m-0 mb-[3px] text-[13px] font-bold tracking-[-0.02em] text-ink">
              Quick actions
            </h2>
            <p className="m-0 text-[9px] leading-[1.7] text-muted">
              Keep your marketplace presence up to date.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2.5 max-md:grid-cols-1">
          <Link
            to="/seller-dashboard/create-listing"
            className="grid grid-cols-[30px_1fr] gap-x-2 gap-y-1 border border-line-soft bg-surface-tint-soft p-3 [&>svg]:row-span-2 [&>svg]:w-[19px] [&>svg]:text-eyebrow"
          >
            <Plus /> <b className="text-[9px] text-ink-soft">Create a listing</b>
            <span className="text-[8px] text-muted">Add another material to your catalog.</span>
          </Link>
          <Link
            to="/seller-dashboard/listings"
            className="grid grid-cols-[30px_1fr] gap-x-2 gap-y-1 border border-line-soft bg-surface-tint-soft p-3 [&>svg]:row-span-2 [&>svg]:w-[19px] [&>svg]:text-eyebrow"
          >
            <Package /> <b className="text-[9px] text-ink-soft">Manage listings</b>
            <span className="text-[8px] text-muted">Review active supply and updates.</span>
          </Link>
          <Link
            to="/seller-dashboard/offers"
            className="grid grid-cols-[30px_1fr] gap-x-2 gap-y-1 border border-line-soft bg-surface-tint-soft p-3 [&>svg]:row-span-2 [&>svg]:w-[19px] [&>svg]:text-eyebrow"
          >
            <HandCoins /> <b className="text-[9px] text-ink-soft">Review offers</b>
            <span className="text-[8px] text-muted">Respond to buyer interest.</span>
          </Link>
        </div>
      </div>
    </>
  )
}

function SellerListings() {
  const { myListings, user, setListingPaused, deleteListing } = useApp()
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState('')
  const [search, setSearch] = useState('')
  const visible = myListings.filter((item) =>
    `${item.name} ${item.location} ${item.status}`.toLowerCase().includes(search.toLowerCase()),
  )

  async function run(id: string, action: () => Promise<void>, message: string, name: string) {
    setBusyId(id)
    setNotice('')
    try {
      await action()
      setNotice(message.replace('{name}', name))
    } catch {
      setNotice('Could not update the listing. Please try again.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <>
      <DashPageHeader
        eyebrow="Seller workspace"
        title="My listings"
        text="Manage materials you’ve added to the marketplace."
        action={
          <Link
            className={buttonClasses({
              variant: 'solid',
              className: 'shrink-0 min-h-[39px] text-[10px] max-md:min-h-[35px]',
            })}
            to="/seller-dashboard/create-listing"
          >
            <Plus size={16} /> Create listing
          </Link>
        }
      />
      {user && user.status !== 'approved' ? (
        <InlineNotice
          text="Your seller profile is awaiting administrator verification. You can prepare details now and publish listings after approval."
          className="mb-3"
        />
      ) : null}
      {notice && <InlineNotice text={notice} className="mb-3" />}
      <div className="overflow-hidden rounded-[3px] border border-line bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-line-soft px-3.5 py-3 max-md:flex-col max-md:items-start">
          <b className="text-[10px] text-ink-soft">{visible.length} listings</b>
          <div className="relative flex w-[200px] flex-none items-center max-md:w-full">
            <Search size={15} className="absolute left-[11px] text-subtle" />
            <input
              placeholder="Search my listings"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 w-full rounded-[3px] border border-input-border bg-input pr-3 pl-[34px] text-[9px] text-ink outline-none"
            />
          </div>
        </div>
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[670px] border-collapse text-left">
            <thead>
              <tr>
                {['Material', 'Location', 'Quantity', 'Price', 'Status', 'Actions'].map((head) => (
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
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    <Link
                      className="font-[650] text-ink-soft hover:text-link"
                      to={`/marketplace/${item.id}`}
                    >
                      {item.name}
                    </Link>
                    <small className="mt-1 block max-w-[225px] truncate text-[8px] text-subtle">
                      {item.seller}
                    </small>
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
                    <span
                      className={`inline-flex rounded-[2px] px-1.5 py-1 text-[8px] whitespace-nowrap ${
                        item.status === 'removed'
                          ? 'bg-danger-soft text-danger'
                          : item.paused
                            ? 'bg-surface-warm text-pending'
                            : 'bg-surface-tint text-chip-text'
                      }`}
                    >
                      {item.status === 'removed' ? 'Removed' : item.paused ? 'Paused' : 'Active'}
                    </span>
                  </td>
                  <td className="border-t border-line-soft px-3 py-[11px] align-middle text-[9px] text-muted">
                    {item.status === 'removed' ? (
                      <span className="text-[8px] text-subtle">No actions</span>
                    ) : (
                      <div className="flex gap-1">
                        <Link
                          title="Edit listing"
                          className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link"
                          to={`/seller-dashboard/create-listing?id=${item.id}`}
                        >
                          <Pencil size={15} />
                        </Link>
                        <button
                          title={item.paused ? 'Activate listing' : 'Pause listing'}
                          disabled={busyId === item.id}
                          className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                          onClick={() =>
                            void run(
                              item.id,
                              () => setListingPaused(item.id, !item.paused),
                              item.paused ? '{name} activated.' : '{name} paused.',
                              item.name,
                            )
                          }
                        >
                          {item.paused ? <Play size={15} /> : <Pause size={15} />}
                        </button>
                        <button
                          title="Delete listing"
                          disabled={busyId === item.id}
                          className="grid h-[26px] w-[27px] place-items-center rounded-[2px] border border-line bg-surface-tint-soft text-muted hover:border-eyebrow hover:text-link disabled:opacity-50"
                          onClick={() => {
                            if (window.confirm(`Remove ${item.name} from the marketplace?`)) {
                              void run(
                                item.id,
                                () => deleteListing(item.id),
                                '{name} removed from listings.',
                                item.name,
                              )
                            }
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-[10px] text-muted">
                    No listings yet. Create your first listing to appear in the marketplace.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

export default function SellerDashboard() {
  const { myListings, offers } = useApp()
  const [stats, setStats] = useState<AnalyticsData | null>(null)

  useEffect(() => {
    let active = true
    api<AnalyticsData>('/api/analytics')
      .then((data) => {
        if (active) setStats(data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  return (
    <DashboardLayout type="seller">
      <Routes>
        <Route path="create-listing" element={<ListingForm />} />
        <Route path="listings" element={<SellerListings />} />
        <Route
          path="offers"
          element={
            <>
              <DashPageHeader
                eyebrow="Seller workspace"
                title="Offers received"
                text="Review and respond to incoming buyer offers."
              />
              <OffersTable rows={offers} seller />
            </>
          }
        />
        <Route path="messages" element={<MessageDemo />} />
        <Route
          path="transactions"
          element={
            <>
              <DashPageHeader
                eyebrow="Seller workspace"
                title="Transactions"
                text="Record of completed and in-progress exchanges."
              />
              <TransactionsTable />
            </>
          }
        />
        <Route path="analytics" element={<AnalyticsView type="seller" />} />
        <Route path="profile" element={<ProfileSettings type="seller" />} />
        <Route path="*" element={<SellerOverview listings={myListings} stats={stats} />} />
      </Routes>
    </DashboardLayout>
  )
}
