import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { cn } from '../../utils/cn'
import Button from './Button'

export default function SectionHeading({
  eyebrow,
  title,
  description,
  actionLabel,
  actionTo,
  icon,
  className = '',
}) {
  return (
    <div className={cn('flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <div className="flex items-center gap-3">
          {icon}
          <h2 className="heading-section">{title}</h2>
        </div>
        {description && <p className="body-muted mt-4 max-w-xl">{description}</p>}
      </div>

      {actionTo && actionLabel && (
        <Button as={Link} to={actionTo} variant="secondary" size="sm" iconRight={<ChevronRight size={16} />}>
          {actionLabel}
        </Button>
      )}
    </div>
  )
}
