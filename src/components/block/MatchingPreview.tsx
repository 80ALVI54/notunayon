import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Sparkles } from 'lucide-react'
import { useApp } from '../../context/useApp.ts'
import { marketplaceLabel } from '../../utils/marketplace.ts'
import { calculateDemoMatches } from '../../utils/matching.ts'
import { motion } from 'motion/react'
import { fadeUp, staggerProps } from '../../motion/index.tsx'

export default function MatchingPreview() {
  const { t } = useTranslation()
  const { listings } = useApp()
  const rows = calculateDemoMatches(listings).slice(0, 3)

  return (
    <motion.div
      className="rounded-[5px] border border-line bg-surface p-5 shadow-[0_9px_26px_rgba(28,57,38,0.05)] dark:shadow-none"
      {...staggerProps(0.06, 0.03)}
    >
      <motion.div
        className="flex items-center justify-between border-b border-line-soft pb-3.5"
        variants={fadeUp}
      >
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-[4px] bg-ochre-soft text-ochre">
            <Sparkles size={16} />
          </span>
          <div>
            <b className="block text-[11px] text-ink">Supplier match preview</b>
            <small className="mt-[3px] block text-[9px] text-muted">
              {marketplaceLabel(t, 'Rice Husk', { fixed: true })} · 1–5 MT
            </small>
          </div>
        </div>
      </motion.div>
      {rows.length === 0 && (
        <p className="m-0 border-b border-line-soft py-3.5 text-[9px] leading-[1.7] text-muted">
          No supplier matches yet. Matches appear when marketplace listings fit your sourcing
          profile.
        </p>
      )}
      {rows.map(({ listing, score, distance, reasons }, index) => (
        <motion.div
          key={listing.id}
          variants={fadeUp}
          whileHover={{ x: 3 }}
          transition={{ duration: 0.2 }}
        >
          <Link
            className="flex items-center gap-[11px] border-b border-line-soft py-3.5"
            to={`/marketplace/${listing.id}`}
          >
            <div className="font-serif text-[15px] text-subtle">0{index + 1}</div>
            <div className="min-w-0 flex-1">
              <b className="block text-[11px] text-ink">{listing.seller}</b>
              <span className="mt-[3px] block text-[9px] text-muted">
                {marketplaceLabel(t, listing.name, { id: listing.id })} · {listing.location} ·{' '}
                {distance}
              </span>
              <small className="mt-1 block text-[9px] text-eyebrow">{reasons[0]}</small>
            </div>
            <strong className="text-right text-[14px] text-link">
              {score}%
              <small className="block text-[8px] font-medium text-subtle">fit score</small>
            </strong>
          </Link>
        </motion.div>
      ))}
      <motion.p className="mt-[13px] mb-0 text-[9px] leading-[1.7] text-muted" variants={fadeUp}>
        Match score reflects material compatibility, distance, available volume, and listed price.
      </motion.p>
    </motion.div>
  )
}
