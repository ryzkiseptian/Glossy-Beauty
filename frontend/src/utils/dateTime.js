const WIB_TIME_ZONE = 'Asia/Jakarta'

export function formatWibDateTime(value, fallback = '-') {
  if (!value) return fallback

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return fallback
  }

  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatWibDateShort(value, fallback = '-') {
  if (!value) return fallback

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return fallback
  }

  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatWibTimeShort(value, fallback = '-') {
  if (!value) return fallback

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return fallback
  }

  return `${new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)} WIB`
}

export function formatWibDateTimeWithZone(value, fallback = '-') {
  const dateLabel = formatWibDateShort(value, '')
  const timeLabel = formatWibTimeShort(value, '')

  if (!dateLabel || !timeLabel) {
    return fallback
  }

  return `${dateLabel} | ${timeLabel}`
}
