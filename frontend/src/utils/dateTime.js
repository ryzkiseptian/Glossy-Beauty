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

export function formatWibDateTimeWithZone(value, fallback = '-') {
  const formatted = formatWibDateTime(value, '')

  if (!formatted) {
    return fallback
  }

  return `${formatted} WIB`
}
