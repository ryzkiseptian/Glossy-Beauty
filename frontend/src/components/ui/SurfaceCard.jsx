import { createElement } from 'react'
import { cn } from '../../utils/cn'

const VARIANTS = {
  default: 'rounded-panel border border-brand-100 bg-surface-0 shadow-card',
  soft: 'rounded-card border border-brand-100 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(252,248,247,0.92))] shadow-soft',
  subtle: 'rounded-card border border-brand-100 bg-surface-50 shadow-soft',
  dark: 'rounded-panel bg-[linear-gradient(145deg,#2b2527_0%,#4c4045_55%,#8f5f6b_100%)] text-white shadow-elevated',
}

export default function SurfaceCard({
  as = 'div',
  variant = 'default',
  className = '',
  children,
  ...props
}) {
  return createElement(
    as,
    {
      className: cn('overflow-hidden', VARIANTS[variant] || VARIANTS.default, className),
      ...props,
    },
    children
  )
}
