import { createMidtransPayment } from '../services/checkout'
import { loadMidtransSnap } from './loadMidtransSnap'

export async function openMidtransPayment({ orderId, callbacks = {} }) {
  const payment = await createMidtransPayment(orderId)
  const snap = await loadMidtransSnap({
    snapJsUrl: payment.snap_js_url,
    clientKey: payment.client_key,
  })

  if (!snap || !payment.snap_token) {
    throw new Error('MIDTRANS_SNAP_UNAVAILABLE')
  }

  return new Promise((resolve) => {
    snap.pay(payment.snap_token, {
      onSuccess: (result) => {
        callbacks.onSuccess?.(result, payment)
        resolve({ state: 'success', result, payment })
      },
      onPending: (result) => {
        callbacks.onPending?.(result, payment)
        resolve({ state: 'pending', result, payment })
      },
      onError: (result) => {
        callbacks.onError?.(result, payment)
        resolve({ state: 'error', result, payment })
      },
      onClose: () => {
        callbacks.onClose?.(payment)
        resolve({ state: 'close', payment })
      },
    })
  })
}
