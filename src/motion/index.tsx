import { useInView, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import type { Transition, Variants } from 'motion/react'

export { useInView, useReducedMotion, useScroll, useSpring, useTransform }
export type { Transition, Variants }

export const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1]
export const EASE_IN_OUT: [number, number, number, number] = [0.4, 0, 0.2, 1]

export const DURATION = { fast: 0.2, base: 0.42, slow: 0.62 } as const

export const VIEWPORT = { once: true, amount: 0.16, margin: '0px 0px -6% 0px' } as const

export function revealVariants(delay = 0, y = 20): Variants {
  return {
    hidden: { opacity: 0, y },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: DURATION.base, ease: EASE_OUT, delay },
    },
  }
}

export const fadeUp = revealVariants()
export const fadeUpSmall = revealVariants(0, 10)

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: DURATION.base, ease: EASE_OUT } },
}

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 12 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: DURATION.base, ease: EASE_OUT },
  },
}

export function stagger(staggerChildren = 0.08, delayChildren = 0): Variants {
  return {
    hidden: {},
    visible: { transition: { staggerChildren, delayChildren } },
  }
}

export function revealProps(delay = 0, y = 20) {
  return {
    variants: revealVariants(delay, y),
    initial: 'hidden' as const,
    whileInView: 'visible' as const,
    viewport: VIEWPORT,
  }
}

export function staggerProps(staggerChildren = 0.08, delayChildren = 0) {
  return {
    variants: stagger(staggerChildren, delayChildren),
    initial: 'hidden' as const,
    whileInView: 'visible' as const,
    viewport: VIEWPORT,
  }
}

export const pageTransitions: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.34, ease: EASE_OUT } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.18, ease: EASE_IN_OUT } },
}

export const liftHover = { y: -3, transition: { duration: 0.2, ease: EASE_OUT } }
export const pressTap = { scale: 0.97 }
