const STORAGE_KEY = 'glossy-otp-session'

export function saveOtpSession({ email, requestToken, intent = 'login', otpPreview = '', resendCooldown = 0 }) {
  if (typeof window === 'undefined') return
  if (!email || !requestToken) return

  const safeCooldown = Math.max(0, Number(resendCooldown) || 0)

  window.sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      email,
      requestToken,
      intent,
      otpPreview,
      resendAvailableAt: Date.now() + safeCooldown * 1000,
    })
  )
}

export function readOtpSession() {
  if (typeof window === 'undefined') return null

  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)

    if (!raw) return null

    const parsed = JSON.parse(raw)

    if (
      !parsed
      || typeof parsed.email !== 'string'
      || typeof parsed.requestToken !== 'string'
      || !parsed.email.trim()
      || !parsed.requestToken.trim()
    ) {
      return null
    }

    const resendAvailableAt = Number(parsed.resendAvailableAt) || 0
    const resendCooldown = Math.max(0, Math.ceil((resendAvailableAt - Date.now()) / 1000))

    return {
      email: parsed.email,
      requestToken: parsed.requestToken,
      intent: typeof parsed.intent === 'string' && parsed.intent ? parsed.intent : 'login',
      otpPreview: typeof parsed.otpPreview === 'string' ? parsed.otpPreview : '',
      resendCooldown,
    }
  } catch {
    return null
  }
}

export function clearOtpSession() {
  if (typeof window === 'undefined') return

  window.sessionStorage.removeItem(STORAGE_KEY)
}
