import { Link } from 'react-router-dom'
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react'
import Button from './Button'
import PageContainer from './PageContainer'
import SurfaceCard from './SurfaceCard'
import BrandLogo from './BrandLogo'

export function PageLoader({ label = 'Memuat halaman...' }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="rounded-[1.25rem] bg-white px-3 py-2 shadow-soft">
          <BrandLogo size="sm" className="h-12" />
        </div>
        <span className="loader-orb" aria-hidden="true" />
        <div>
          <p className="eyebrow mx-auto">Glossy Beauty</p>
          <p className="text-sm font-semibold text-ink-700">{label}</p>
        </div>
      </div>
    </div>
  )
}

export function InlineLoader({ label = 'Memuat data...' }) {
  return (
    <div className="flex items-center gap-3 text-sm font-medium text-ink-600">
      <span className="loader-orb h-6 w-6 border-2" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionTo = '/',
  icon = <AlertCircle size={28} />,
}) {
  return (
    <PageContainer className="py-16">
      <SurfaceCard className="mx-auto max-w-2xl px-8 py-14 text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-brand-500">
          {icon}
        </div>
        <h1 className="heading-display">{title}</h1>
        {description && (
          <p className="body-muted mx-auto mt-4 max-w-xl">{description}</p>
        )}
        {actionLabel && (
          <Button as={Link} to={actionTo} size="lg" className="mt-8" iconLeft={<ArrowLeft size={16} />}>
            {actionLabel}
          </Button>
        )}
      </SurfaceCard>
    </PageContainer>
  )
}

export function SuccessState({ title, description, children }) {
  return (
    <SurfaceCard className="mx-auto max-w-3xl px-8 py-12 text-center">
      <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-success-50 text-success-500">
        <CheckCircle2 size={32} />
      </div>
      <h1 className="heading-display">{title}</h1>
      {description && <p className="body-muted mx-auto mt-4 max-w-2xl">{description}</p>}
      {children}
    </SurfaceCard>
  )
}
