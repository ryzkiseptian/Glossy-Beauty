import { Search } from 'lucide-react'
import Button from '../ui/Button'
import Input from '../ui/Input'
import Badge from '../ui/Badge'
import { InlineLoader } from '../ui/PageState'
import { cn } from '../../utils/cn'
import { formatWibDateTimeWithZone } from '../../utils/dateTime'

export const ADMIN_BUTTON_CLASS = 'rounded-md'
export const ADMIN_BADGE_CLASS = 'rounded-md px-2 py-1 text-[10px] font-medium tracking-normal'
export const ADMIN_SELECT_CLASS =
  'w-full rounded-lg border border-surface-200 bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition focus:border-brand-300 focus:ring-2 focus:ring-brand-100'

export function AdminPageHeader({ kicker, title, note, meta, action }) {
  return (
    <div className="admin-page-header">
      <div>
        <p className="admin-page-kicker">{kicker}</p>
        <h2 className="admin-page-title">{title}</h2>
        {note ? <p className="admin-page-note">{note}</p> : null}
      </div>
      {(meta || action) && (
        <div className="flex flex-wrap items-center gap-2">
          {meta ? <span className="admin-page-meta">{meta}</span> : null}
          {action}
        </div>
      )}
    </div>
  )
}

export function AdminStatCard({ label, value, hint }) {
  return (
    <div className="admin-stat-box">
      <p className="admin-stat-label">{label}</p>
      <p className="admin-stat-value">{value}</p>
      {hint ? <p className="mt-1 text-xs text-ink-500">{hint}</p> : null}
    </div>
  )
}

export function AdminPanel({ className = '', children }) {
  return <div className={cn('admin-panel-clean', className)}>{children}</div>
}

export function AdminSectionHeader({ title, description, action, className = '' }) {
  return (
    <div className={cn('flex items-start justify-between gap-3', className)}>
      <div>
        <p className="text-sm font-semibold text-ink-900">{title}</p>
        {description ? <p className="mt-1 text-sm text-ink-500">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function AdminSearchField({ value, onChange, placeholder }) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
      <Input value={value} onChange={onChange} className="rounded-lg py-2.5 pl-9 pr-3" placeholder={placeholder} />
    </div>
  )
}

export function AdminStatusBadge({ children, variant = 'neutral', className = '' }) {
  return (
    <Badge variant={variant} className={cn(ADMIN_BADGE_CLASS, className)}>
      {children}
    </Badge>
  )
}

export function AdminAuditMeta({ date, actorName, fallbackActor = 'Sistem' }) {
  return (
    <div className="admin-audit-meta">
      <p className="admin-table-meta">{formatWibDateTimeWithZone(date)}</p>
      <p className="admin-audit-actor">oleh {actorName?.trim() || fallbackActor}</p>
    </div>
  )
}

export function AdminFormField({ label, helper = '', children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink-900">{label}</span>
      {children}
      {helper ? <span className="mt-1.5 block text-xs text-ink-500">{helper}</span> : null}
    </label>
  )
}

export function AdminLoadingRow({ label }) {
  return (
    <div className="px-4 py-8">
      <InlineLoader label={label} />
    </div>
  )
}

export function AdminEmptyState({ title, description, action }) {
  return (
    <div className="px-4 py-10 text-center">
      <p className="text-sm font-medium text-ink-900">{title}</p>
      {description ? <p className="mt-1 text-sm text-ink-500">{description}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  )
}

export function AdminPagination({ currentPage, lastPage, isBusy = false, onPrev, onNext }) {
  if (lastPage <= 1) {
    return null
  }

  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <Button
        variant="secondary"
        size="sm"
        className={ADMIN_BUTTON_CLASS}
        disabled={currentPage <= 1 || isBusy}
        onClick={onPrev}
      >
        Sebelumnya
      </Button>
      <span className="text-sm text-ink-500">Halaman {currentPage} dari {lastPage}</span>
      <Button
        variant="secondary"
        size="sm"
        className={ADMIN_BUTTON_CLASS}
        disabled={currentPage >= lastPage || isBusy}
        onClick={onNext}
      >
        Berikutnya
      </Button>
    </div>
  )
}
