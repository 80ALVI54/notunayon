import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { useReducedMotion, revealProps } from '../../motion/index.tsx'

interface SectionHeadingProps {
  eyebrow: string
  title: string
  text?: string
  action?: ReactNode
  titleClassName?: string
}

export default function SectionHeading({
  eyebrow,
  title,
  text,
  action,
  titleClassName = '',
}: SectionHeadingProps) {
  const prefersReducedMotion = useReducedMotion()
  const reveal = (delay: number) => (prefersReducedMotion ? {} : revealProps(delay, 12))

  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-6 max-md:mb-6 max-md:items-start">
      <div>
        <motion.span
          className="inline-block text-[10px] font-[760] tracking-[0.13em] text-eyebrow uppercase"
          {...reveal(0)}
        >
          {eyebrow}
        </motion.span>
        <motion.h2
          className={`mt-2.5 mb-2.5 font-serif text-[clamp(31px,3vw,42px)] leading-[1.12] font-medium tracking-[-0.045em] text-ink max-md:text-[32px] ${titleClassName}`}
          {...reveal(0.08)}
        >
          {title}
        </motion.h2>
        {text && (
          <motion.p
            className="mb-0 max-w-[590px] text-[13px] leading-[1.7] text-muted"
            {...reveal(0.16)}
          >
            {text}
          </motion.p>
        )}
      </div>
      {action && <motion.div {...reveal(0.24)}>{action}</motion.div>}
    </div>
  )
}
