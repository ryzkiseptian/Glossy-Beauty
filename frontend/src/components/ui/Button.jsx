import { cn } from '../../utils/cn'

const VARIANTS = {
  primary: 'bg-brand-500 text-white shadow-[0_16px_28px_rgba(180,84,108,0.22)] hover:-translate-y-0.5 hover:bg-brand-600 hover:shadow-[0_20px_36px_rgba(159,70,93,0.24)]',
  secondary: 'border border-surface-200 bg-surface-50 text-ink-800 hover:border-brand-200 hover:bg-white',
  outline: 'border border-surface-200 bg-white text-ink-800 hover:border-brand-200 hover:bg-surface-50/70',
  ghost: 'bg-transparent text-ink-700 hover:bg-surface-50',
  dark: 'bg-ink-900 text-white shadow-[0_14px_28px_rgba(43,37,39,0.16)] hover:-translate-y-0.5 hover:bg-ink-800',
}

const SIZES = {
  sm: 'h-10 px-4 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-[15px]',
}

export default function Button({
  as: Component = 'button',
  children,
  className = '',
  variant = 'primary',
  size = 'md',
  iconLeft,
  iconRight,
  disabled = false,
  type = 'button',
  ...props
}) {
  return (
    <Component
      type={Component === 'button' ? type : undefined}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    >
      {iconLeft}
      <span>{children}</span>
      {iconRight}
    </Component>
  )
}
