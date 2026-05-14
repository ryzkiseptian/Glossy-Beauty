import { createMidtransPayment } from '../services/checkout'
import { loadMidtransSnap } from './loadMidtransSnap'

async function runSafely(callback, ...args) {
  if (!callback) return

  try {
    await callback(...args)
  } catch (error) {
    console.error('[openMidtransPayment][callback]', error)
  }
}

export async function openMidtransPayment({ orderId, callbacks = {} }) {
  const payment = await createMidtransPayment(orderId)
  await runSafely(callbacks.onPrepared, payment)
  const snap = await loadMidtransSnap({
    snapJsUrl: payment.snap_js_url,
    clientKey: payment.client_key,
  })

  if (!snap || typeof snap.pay !== 'function' || !payment.snap_token) {
    throw new Error('MIDTRANS_SNAP_UNAVAILABLE')
  }

  return new Promise((resolve, reject) => {
    const finalize = (state, result, callback) => {
      void runSafely(callback, result, payment).finally(() => {
        resolve(result ? { state, result, payment } : { state, payment })
      })
    }

    try {
      snap.pay(payment.snap_token, {
        onSuccess: (result) => finalize('success', result, callbacks.onSuccess),
        onPending: (result) => finalize('pending', result, callbacks.onPending),
        onError: (result) => finalize('error', result, callbacks.onError),
        onClose: () => {
          void runSafely(callbacks.onClose, payment).finally(() => {
            resolve({ state: 'close', payment })
          })
        },
      })
    } catch (error) {
      reject(error)
    }
  })
}
