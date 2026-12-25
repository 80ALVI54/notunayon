import type { HTMLMotionProps } from 'motion/react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { useReducedMotion } from '../../motion/index.tsx'
import { liftHover, pressTap } from '../../motion/index.tsx'
import { buttonClasses, type ButtonSize, type ButtonVariant } from './buttonStyles.ts'

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children: ReactNode
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
}

export default function Button({
  children,
  variant = 'solid',
  size = 'md',
  className = '',
  ...props
}: ButtonProps) {
  const prefersReducedMotion = useReducedMotion()
  return (
    <motion.button
      className={buttonClasses({ variant, size, className })}
      whileHover={prefersReducedMotion ? undefined : liftHover}
      whileTap={prefersReducedMotion ? undefined : pressTap}
      {...props}
    >
      {children}
    </motion.button>
  )
}
