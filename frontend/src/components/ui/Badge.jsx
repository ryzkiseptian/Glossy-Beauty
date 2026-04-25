import { cn } from '../../utils/cn'

const VARIANTS = {
  primary: 'border border-brand-200 bg-brand-50 text-brand-600',
  neutral: 'border border-surface-200 bg-white text-ink-700',
  success: 'border border-success-100 bg-success-50 text-success-600',
  danger: 'border border-danger-100 bg-danger-50 text-danger-600',
  soft: 'border border-transparent bg-surface-100 text-ink-700',
}

export default function Badge({ children, className = '', variant = 'primary' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.04em]',
        VARIANTS[variant],
        className
      )}
    >
      {children}
    </span>
  )
}
