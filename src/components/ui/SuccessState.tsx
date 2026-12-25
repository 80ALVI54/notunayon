import { ArrowRight, Check } from 'lucide-react'
import { motion } from 'motion/react'
import { useReducedMotion, fadeUp, scaleIn, type Variants } from '../../motion/index.tsx'

interface SuccessStateProps {
  title: string
  text: string
  close?: () => void
  className?: string
}

export default function SuccessState({ title, text, close, className = '' }: SuccessStateProps) {
  const prefersReducedMotion = useReducedMotion()
  const entrance = (variants: Variants) =>
    prefersReducedMotion
      ? {}
      : { variants, initial: 'hidden' as const, animate: 'visible' as const }

  return (
    <motion.div
      className={`flex flex-col items-center justify-center px-5 py-7 text-center ${className}`}
      {...entrance(fadeUp)}
    >
      <motion.span
        className="grid h-[43px] w-[43px] place-items-center rounded-full bg-surface-tint text-eyebrow"
        {...entrance(scaleIn)}
      >
        <Check size={22} />
      </motion.span>
      <h3 className="mt-3 mb-1 text-[16px] font-semibold tracking-[-0.03em] text-ink">{title}</h3>
      <p className="mb-3 max-w-[350px] text-[11px] leading-[1.7] text-muted">{text}</p>
      {close && (
        <motion.button
          className="inline-flex items-center gap-1.5 border-0 bg-transparent p-0 text-[12px] font-[680] text-link hover:text-link-hover"
          onClick={close}
          whileHover={prefersReducedMotion ? undefined : { x: 2 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
        >
          Continue <ArrowRight size={15} />
        </motion.button>
      )}
    </motion.div>
  )
}
