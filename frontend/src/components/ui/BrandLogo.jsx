import { SITE_BRAND } from '../layout/siteContent'
import { cn } from '../../utils/cn'

const SIZES = {
  xs: 'h-10',
  sm: 'h-12',
  md: 'h-14',
  lg: 'h-16',
  xl: 'h-20',
}

export default function BrandLogo({ size = 'md', className = '' }) {
  return (
    <img
      src={SITE_BRAND.logoPath}
      alt={`${SITE_BRAND.fullName} logo`}
      className={cn('w-auto max-w-full object-contain select-none', SIZES[size] || SIZES.md, className)}
      loading="eager"
      decoding="async"
    />
  )
}
