import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarDays, Eye, HandCoins, TrendingUp } from 'lucide-react'
import { api, errorMessage } from '../../api.ts'
import type { AnalyticsData, DashboardRole } from '../../types/index.ts'
import { marketplaceLabel } from '../../utils/marketplace.ts'
import MiniChart from '../ui/MiniChart.tsx'
import StatCard from '../ui/StatCard.tsx'
import DashPageHeader from './DashPageHeader.tsx'

export default function AnalyticsView({ type }: { type: DashboardRole }) {
  const { t } = useTranslation()
  const buyer = type === 'buyer'
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api<AnalyticsData>('/api/analytics')
      .then((result) => {
        if (active) setData(result)
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Could not load analytics.'))
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <DashPageHeader
        eyebrow={`${type} workspace`}
        title={buyer ? 'Purchase analytics' : 'Listing analytics'}
        text="Track views, offers, monthly volume, and category trends across your activity."
      />
      {error && <p className="mb-3 text-[10px] text-danger">{error}</p>}
      <div className="mb-4 grid grid-cols-4 gap-3 max-md:mb-2.5 max-md:grid-cols-2 max-md:gap-2">
        <StatCard
          icon={<Eye />}
          label={buyer ? 'Materials viewed' : 'Listing views'}
          value={data ? data.views : '…'}
          trend="Last 30 days"
        />
        <StatCard
          icon={<HandCoins />}
          label={buyer ? 'Offers sent' : 'Offers received'}
          value={data ? data.offers : '…'}
          trend="Last 30 days"
        />
        <StatCard
          icon={<TrendingUp />}
          label={buyer ? 'Spend this month' : 'Sales this month'}
          value={data ? `৳${Math.round(data.value).toLocaleString('en-US')}` : '…'}
          trend="Excludes cancelled orders"
        />
        <StatCard
          icon={<CalendarDays />}
          label="Active days"
          value={data ? data.activeDays : '…'}
          trend="Past 30 days"
        />
      </div>
      <div className="mt-3.5 grid grid-cols-2 gap-3.5 max-md:mt-[9px] max-md:grid-cols-1 max-md:gap-[9px]">
        <div className="min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
          <div className="mb-[15px] flex items-start justify-between gap-2.5">
            <div>
              <h2 className="m-0 mb-[3px] text-[13px] font-bold tracking-[-0.02em] text-ink">
                {buyer ? 'Sourcing activity' : 'Listing views'}
              </h2>
              <p className="m-0 text-[9px] leading-[1.7] text-muted">Last 7 days</p>
            </div>
            <span className="inline-flex items-center gap-[5px] rounded-[2px] bg-surface-tint px-[7px] py-[5px] text-[8px] font-[760] tracking-[0.06em] text-chip-text">
              LIVE
            </span>
          </div>
          <MiniChart tall values={data?.weekly} />
          <div className="flex justify-between border-t border-line-soft pt-2.5 text-[9px] text-muted">
            <span>Week to date</span>
            <b className="text-ink-soft">
              {data ? `${data.weeklyTotal} ${buyer ? 'actions' : 'views'}` : '…'}
            </b>
          </div>
        </div>
        <div className="min-w-0 rounded-[3px] border border-line bg-surface p-[17px] max-md:p-[13px]">
          <div className="mb-[15px] flex items-start justify-between gap-2.5">
            <div>
              <h2 className="m-0 mb-[3px] text-[13px] font-bold tracking-[-0.02em] text-ink">
                Category breakdown
              </h2>
              <p className="m-0 text-[9px] leading-[1.7] text-muted">
                {buyer ? 'Offers by material category' : 'Your listings by category'}
              </p>
            </div>
          </div>
          <div className="grid gap-[17px] pt-2">
            {data?.categories.length ? (
              data.categories.map((row) => (
                <div key={row.name} className="grid grid-cols-[100px_1fr_28px] items-center gap-[7px]">
                  <span className="text-[8px] text-muted">
                    {marketplaceLabel(t, row.name, { type: 'category' })}
                  </span>
                  <div className="h-1.5 rounded-[5px] bg-surface-tint">
                    <i
                      className="block h-full rounded-[5px] bg-eyebrow"
                      style={{ width: `${row.percent}%` }}
                    />
                  </div>
                  <b className="text-right text-[8px] text-ink-soft">{row.percent}%</b>
                </div>
              ))
            ) : (
              <p className="m-0 py-4 text-[9px] text-muted">
                {data ? 'No category activity yet.' : 'Loading…'}
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
