import { Search } from 'lucide-react'
import Button from '../ui/Button'
import Input from '../ui/Input'
import Badge from '../ui/Badge'
import { InlineLoader } from '../ui/PageState'
import { cn } from '../../utils/cn'
import { formatWibDateShort, formatWibTimeShort } from '../../utils/dateTime'

export const ADMIN_BUTTON_CLASS = 'rounded-md shadow-none hover:translate-y-0'
export const ADMIN_SUBTLE_BUTTON_CLASS = 'rounded-md shadow-none hover:translate-y-0'
export const ADMIN_BADGE_CLASS = 'rounded-md px-2 py-1 text-[11px] font-medium leading-none tracking-normal'
export const ADMIN_SELECT_CLASS =
  'w-full rounded-lg border border-surface-200 bg-white px-3 py-2.5 text-sm text-ink-900 outline-none transition focus:border-brand-300 focus:ring-2 focus:ring-brand-100'
export const ADMIN_TABLE_CONTROL_CLASS =
  'rounded-md border border-surface-200 bg-white px-3 py-2 text-[13px] leading-5 text-ink-900 outline-none transition focus:border-brand-200 focus:ring-2 focus:ring-brand-100'

const ADMIN_TABLE_ACTION_TONE_CLASS = {
  neutral: 'border border-surface-200 bg-white text-ink-600 hover:border-surface-300 hover:bg-surface-50',
  muted: 'border border-surface-200 bg-surface-50 text-ink-700 hover:border-surface-300 hover:bg-white',
  primary: 'border border-ink-900 bg-ink-900 text-white hover:border-ink-800 hover:bg-ink-800',
  danger: 'border border-danger-100 bg-white text-danger-600 hover:border-danger-200 hover:bg-danger-50 hover:text-danger-700',
}

const ADMIN_NOTE_TONE_CLASS = {
  neutral: 'admin-note admin-note-neutral',
  warning: 'admin-note admin-note-warning',
  danger: 'admin-note admin-note-danger',
  success: 'admin-note admin-note-success',
}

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
    <div className={cn('flex flex-col items-start gap-2.5', className)}>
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

export function AdminNote({ title, children, tone = 'neutral', className = '' }) {
  return (
    <div className={cn(ADMIN_NOTE_TONE_CLASS[tone] || ADMIN_NOTE_TONE_CLASS.neutral, className)}>
      {title ? <p className="admin-note-title">{title}</p> : null}
      <div className="admin-note-body">{children}</div>
    </div>
  )
}

export function AdminReadonlyField({ label, value, helper = '' }) {
  return (
    <div className="admin-readonly-field">
      <p className="admin-readonly-label">{label}</p>
      <p className="admin-readonly-value">{value || '-'}</p>
      {helper ? <p className="admin-readonly-helper">{helper}</p> : null}
    </div>
  )
}

export function AdminEditorSection({ title, description = '', children, className = '' }) {
  return (
    <div className={cn('rounded-xl border border-surface-200 bg-white p-4', className)}>
      {title ? <p className="text-sm font-semibold text-ink-900">{title}</p> : null}
      {description ? <p className="mt-1 text-sm text-ink-500">{description}</p> : null}
      <div className={cn(title || description ? 'mt-3' : '', 'space-y-3')}>{children}</div>
    </div>
  )
}

export function AdminInlineActions({ children, className = '' }) {
  return <div className={cn('admin-inline-actions', className)}>{children}</div>
}

export function AdminFormActions({
  title = '',
  note = '',
  primaryAction,
  secondaryAction = null,
  tertiaryAction = null,
  children = null,
  className = '',
}) {
  return (
    <div className={cn('admin-form-actions', className)}>
      {title || note ? (
        <div className="admin-form-actions-copy">
          {title ? <p className="admin-form-actions-title">{title}</p> : null}
          {note ? <p className="admin-form-actions-note">{note}</p> : null}
        </div>
      ) : null}

      <AdminInlineActions>
        {primaryAction}
        {secondaryAction}
        {tertiaryAction}
        {children}
      </AdminInlineActions>
    </div>
  )
}

export function AdminChoiceButton({ children, active = false, className = '', ...props }) {
  return (
    <button
      type="button"
      className={cn(
        'flex min-h-10 items-center justify-center rounded-md border px-3 py-2 text-sm font-medium transition',
        active
          ? 'border-brand-200 bg-brand-50 text-brand-700'
          : 'border-surface-200 bg-white text-ink-600 hover:border-brand-200 hover:bg-surface-50',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function AdminTableActionButton({ children, tone = 'neutral', className = '', ...props }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn(
        'h-8 rounded-md px-2.5 text-[12px] font-medium shadow-none transition gap-1.5',
        ADMIN_TABLE_ACTION_TONE_CLASS[tone] || ADMIN_TABLE_ACTION_TONE_CLASS.neutral,
        className
      )}
      {...props}
    >
      {children}
    </Button>
  )
}

export function AdminAuditMeta({ date, actorName, fallbackActor = 'Sistem' }) {
  const dateLabel = formatWibDateShort(date)
  const timeLabel = formatWibTimeShort(date, '')
  const actorLabel = actorName?.trim() || fallbackActor

  return (
    <div className="admin-audit-meta">
      <p className="admin-audit-date">{dateLabel}</p>
      <p className="admin-audit-detail">{timeLabel ? `${timeLabel} | ${actorLabel}` : actorLabel}</p>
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
