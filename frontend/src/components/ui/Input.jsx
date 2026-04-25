import { forwardRef } from 'react'
import { cn } from '../../utils/cn'

const baseClassName = 'w-full rounded-2xl border border-brand-200 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition placeholder:text-ink-500 focus:border-brand-300 focus:ring-4 focus:ring-brand-100'

const Input = forwardRef(function Input(
  { className = '', as = 'input', ...props },
  ref
) {
  const Component = as

  return <Component ref={ref} className={cn(baseClassName, className)} {...props} />
})

export default Input
