import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCcw, Save } from 'lucide-react'
import toast from 'react-hot-toast'
import { getAdminOrders, updateAdminOrderStatus } from '../../services/admin'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { InlineLoader } from '../../components/ui/PageState'
import {
  ADMIN_BUTTON_CLASS,
  ADMIN_SELECT_CLASS,
  AdminAuditMeta,
  AdminPageHeader,
  AdminPagination,
  AdminPanel,
  AdminSearchField,
  AdminStatCard,
  AdminStatusBadge,
} from '../../components/admin/AdminPrimitives'
import {
  getOrderStatusMeta,
  getPaymentStatusMeta,
  isOutstandingPayment,
  isSuccessfulPayment,
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from '../../utils/orderStatusMeta'

const formatRp = (value) => `Rp ${Number(value || 0).toLocaleString('id-ID')}`
const totalOperationalCost = (order) => (
  Number(order.payment_gateway_fee || 0)
  + Number(order.shipping_subsidy_cost || 0)
  + Number(order.packaging_cost || 0)
  + Number(order.other_operational_cost || 0)
)

const isMidtransManagedOrder = (order) => Boolean(
  order.kode_midtrans
  || order.metode_bayar === 'midtrans'
  || order.gateway_pembayaran === 'Midtrans'
  || order.pembayaran_terakhir?.provider === 'midtrans'
)

function resolveErrorMessage(error, fallback) {
  if (error?.response?.data?.message) return error.response.data.message

  const validationErrors = error?.response?.data?.errors
  if (validationErrors && typeof validationErrors === 'object') {
    const firstError = Object.values(validationErrors).flat()[0]
    if (firstError) return firstError
  }

  return fallback
}

export default function AdminOrdersPage() {
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState({
    search: '',
    status: 'all',
    payment_status: 'all',
    page: 1,
  })
  const [drafts, setDrafts] = useState({})

  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ['admin-orders', filters],
    queryFn: () =>
      getAdminOrders({
        per_page: 10,
        page: filters.page,
        search: filters.search || undefined,
        status: filters.status !== 'all' ? filters.status : undefined,
        payment_status: filters.payment_status !== 'all' ? filters.payment_status : undefined,
      }),
  })

  const rows = useMemo(() => data?.data || [], [data?.data])
  const total = data?.summary?.total_orders ?? data?.total ?? 0
  const currentPage = data?.current_page || 1
  const lastPage = data?.last_page || 1
  const pendingCount = data?.summary?.pending_payment_orders ?? rows.filter((order) => isOutstandingPayment(order.status_bayar)).length
  const paidCount = data?.summary?.paid_orders ?? rows.filter((order) => isSuccessfulPayment(order.status_bayar)).length

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }) => updateAdminOrderStatus(id, payload),
    onSuccess: (_, variables) => {
      toast.success('Status pesanan berhasil diperbarui')
      setDrafts((current) => {
        const next = { ...current }
        delete next[variables.id]
        return next
      })
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
    },
    onError: (mutationError) => {
      toast.error(resolveErrorMessage(mutationError, 'Belum bisa memperbarui status pesanan'))
    },
  })

  const getDraft = (order) => drafts[order.id_pesanan] || {
    status: order.status_pesanan,
    payment_status: order.status_bayar,
    shipping_receipt_number: order.no_resi || '',
    shipping_tracking_url: order.tracking_url || '',
    payment_gateway_fee: String(order.payment_gateway_fee ?? 0),
    shipping_subsidy_cost: String(order.shipping_subsidy_cost ?? 0),
    packaging_cost: String(order.packaging_cost ?? 0),
    other_operational_cost: String(order.other_operational_cost ?? 0),
  }

  const hasChanges = (order) => {
    const draft = getDraft(order)

    return (
      draft.status !== order.status_pesanan
      || draft.payment_status !== order.status_bayar
      || draft.shipping_receipt_number !== (order.no_resi || '')
      || draft.shipping_tracking_url !== (order.tracking_url || '')
      || Number(draft.payment_gateway_fee || 0) !== Number(order.payment_gateway_fee || 0)
      || Number(draft.shipping_subsidy_cost || 0) !== Number(order.shipping_subsidy_cost || 0)
      || Number(draft.packaging_cost || 0) !== Number(order.packaging_cost || 0)
      || Number(draft.other_operational_cost || 0) !== Number(order.other_operational_cost || 0)
    )
  }

  const updateDraft = (orderId, patch) => {
    setDrafts((current) => ({
      ...current,
      [orderId]: {
        ...(current[orderId] || {}),
        ...patch,
      },
    }))
  }

  const handleSave = (order) => {
    const draft = getDraft(order)

    if (!hasChanges(order)) {
      toast('Belum ada perubahan status untuk disimpan.')
      return
    }

    saveMutation.mutate({
      id: order.id_pesanan,
      payload: {
        status: draft.status,
        ...(isMidtransManagedOrder(order) ? {} : { payment_status: draft.payment_status }),
        shipping_receipt_number: draft.shipping_receipt_number || null,
        shipping_tracking_url: draft.shipping_tracking_url || null,
        payment_gateway_fee: Number(draft.payment_gateway_fee || 0),
        shipping_subsidy_cost: Number(draft.shipping_subsidy_cost || 0),
        packaging_cost: Number(draft.packaging_cost || 0),
        other_operational_cost: Number(draft.other_operational_cost || 0),
      },
    })
  }

  return (
    <section className="admin-page">
      <AdminPageHeader
        kicker="Pantauan pesanan"
        title="Kelola pesanan"
        note="Status pesanan dan pembayaran diproses dari endpoint admin khusus agar lebih aman dan konsisten."
        meta={`${total} pesanan`}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <AdminStatCard label="Total pesanan" value={isLoading ? '...' : total} />
        <AdminStatCard label="Butuh pembayaran" value={isLoading ? '...' : pendingCount} />
        <AdminStatCard label="Sudah dibayar" value={isLoading ? '...' : paidCount} />
      </div>

      <AdminPanel className="p-4 sm:p-5">
        <div className="admin-toolbar-grid border-b border-surface-200 pb-4">
          <AdminSearchField
            value={filters.search}
            onChange={(event) => setFilters((current) => ({ ...current, page: 1, search: event.target.value }))}
            placeholder="Cari nomor pesanan / nama / email"
          />

          <select
            value={filters.status}
            onChange={(event) => setFilters((current) => ({ ...current, page: 1, status: event.target.value }))}
            className={`${ADMIN_SELECT_CLASS} min-w-0`}
          >
            <option value="all">Semua status order</option>
            {ORDER_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>

          <select
            value={filters.payment_status}
            onChange={(event) => setFilters((current) => ({ ...current, page: 1, payment_status: event.target.value }))}
            className={`${ADMIN_SELECT_CLASS} min-w-0`}
          >
            <option value="all">Semua status bayar</option>
            {PAYMENT_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>

          <Button
            variant="outline"
            size="sm"
            iconLeft={<RefreshCcw size={14} />}
            className={ADMIN_BUTTON_CLASS}
            onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-orders'] })}
            disabled={isFetching}
          >
            Muat ulang
          </Button>
        </div>

        {isFetching && !isLoading && (
          <div className="border-b border-surface-200 px-1 py-3">
            <InlineLoader label="Memperbarui daftar pesanan..." />
          </div>
        )}

        {isError && (
          <div className="mt-4 rounded-lg border border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-600">
            {resolveErrorMessage(error, 'Data pesanan belum bisa dimuat.')}
          </div>
        )}

        <div className="mt-4 admin-table-shell">
          <div className="admin-table-head md:grid-cols-[1.1fr_1fr_0.95fr_0.8fr_0.95fr_0.95fr]">
            <span className="admin-table-label">Aksi</span>
            <span className="admin-table-label">Pesanan</span>
            <span className="admin-table-label">Pembeli</span>
            <span className="admin-table-label">Ringkasan</span>
            <span className="admin-table-label">Dibuat</span>
            <span className="admin-table-label">Diperbarui</span>
          </div>

          <div className="admin-table-body">
            {isLoading ? (
              <div className="px-4 py-8">
                <InlineLoader label="Memuat data pesanan..." />
              </div>
            ) : rows.length === 0 ? (
              <div className="px-4 py-8 text-sm text-ink-500">Belum ada pesanan yang cocok dengan filter ini.</div>
            ) : (
              rows.map((order) => {
                const draft = getDraft(order)
                const orderStatusMeta = getOrderStatusMeta(order.status_pesanan)
                const paymentStatusMeta = getPaymentStatusMeta(order.status_bayar)
                const paymentManagedByGateway = isMidtransManagedOrder(order)

                return (
                  <div key={order.id_pesanan} className="admin-table-row md:grid-cols-[1.1fr_1fr_0.95fr_0.8fr_0.95fr_0.95fr] md:items-start">
                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Aksi</p>
                      <div>
                        <AdminStatusBadge variant={orderStatusMeta.variant}>{orderStatusMeta.label}</AdminStatusBadge>
                      </div>
                      <div className="pt-2">
                        <AdminStatusBadge variant={paymentStatusMeta.variant}>
                          {paymentStatusMeta.label}
                        </AdminStatusBadge>
                      </div>
                      <div className="space-y-3 pt-3">
                        <select
                          value={draft.status}
                          onChange={(event) => updateDraft(order.id_pesanan, { status: event.target.value })}
                          className={ADMIN_SELECT_CLASS}
                          disabled={saveMutation.isPending}
                        >
                          {ORDER_STATUS_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>

                        <select
                          value={draft.payment_status}
                          onChange={(event) => updateDraft(order.id_pesanan, { payment_status: event.target.value })}
                          className={ADMIN_SELECT_CLASS}
                          disabled={saveMutation.isPending || paymentManagedByGateway}
                        >
                          {PAYMENT_STATUS_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>

                        {paymentManagedByGateway && (
                          <p className="text-xs leading-5 text-ink-500">
                            Status bayar Midtrans dikunci dari gateway. Gunakan cek status pembayaran, bukan ubah manual.
                          </p>
                        )}

                        <Input
                          value={draft.shipping_receipt_number}
                          onChange={(event) => updateDraft(order.id_pesanan, { shipping_receipt_number: event.target.value })}
                          placeholder="Nomor resi / AWB"
                          disabled={saveMutation.isPending}
                          className="rounded-xl"
                        />

                        <Input
                          value={draft.shipping_tracking_url}
                          onChange={(event) => updateDraft(order.id_pesanan, { shipping_tracking_url: event.target.value })}
                          placeholder="Link tracking opsional"
                          disabled={saveMutation.isPending}
                          className="rounded-xl"
                        />

                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={draft.payment_gateway_fee}
                          onChange={(event) => updateDraft(order.id_pesanan, { payment_gateway_fee: event.target.value })}
                          placeholder="Fee payment gateway"
                          disabled={saveMutation.isPending}
                          className="rounded-xl"
                        />

                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={draft.shipping_subsidy_cost}
                          onChange={(event) => updateDraft(order.id_pesanan, { shipping_subsidy_cost: event.target.value })}
                          placeholder="Biaya subsidi ongkir"
                          disabled={saveMutation.isPending}
                          className="rounded-xl"
                        />

                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={draft.packaging_cost}
                          onChange={(event) => updateDraft(order.id_pesanan, { packaging_cost: event.target.value })}
                          placeholder="Biaya packaging"
                          disabled={saveMutation.isPending}
                          className="rounded-xl"
                        />

                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={draft.other_operational_cost}
                          onChange={(event) => updateDraft(order.id_pesanan, { other_operational_cost: event.target.value })}
                          placeholder="Biaya operasional lain"
                          disabled={saveMutation.isPending}
                          className="rounded-xl"
                        />

                        {(order.no_resi || draft.shipping_receipt_number) && (
                          <p className="text-xs leading-5 text-ink-500">
                            Resi aktif: {draft.shipping_receipt_number || order.no_resi}
                          </p>
                        )}

                        <Button
                          size="sm"
                          className={`w-full ${ADMIN_BUTTON_CLASS}`}
                          iconLeft={<Save size={14} />}
                          onClick={() => handleSave(order)}
                          disabled={saveMutation.isPending || !hasChanges(order)}
                        >
                          {saveMutation.isPending ? 'Menyimpan...' : 'Simpan status'}
                        </Button>
                      </div>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Pesanan</p>
                      <p className="admin-row-title">{order.kode_pesanan}</p>
                      <p className="admin-row-subtitle mt-1">{order.kode_midtrans || 'Midtrans belum dibuat'}</p>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Pembeli</p>
                      <p className="admin-row-title">{order.nama_customer || '-'}</p>
                      <p className="admin-row-subtitle mt-1 break-all">{order.email_customer || '-'}</p>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Ringkasan</p>
                      <div className="admin-table-summary">
                        <p><strong>Total dibayar:</strong> {formatRp(order.total_harga)}</p>
                        <p><strong>Subtotal produk:</strong> {formatRp(order.subtotal)}</p>
                        <p><strong>Ongkir customer:</strong> {formatRp(order.ongkir)}</p>
                        <p><strong>Diskon voucher:</strong> {order.diskon ? `-${formatRp(order.diskon)}` : formatRp(0)}</p>
                        <p><strong>Channel bayar:</strong> {order.channel_pembayaran || order.gateway_pembayaran || '-'}</p>
                        <p><strong>Item:</strong> {order.detail?.length || 0}</p>
                        <p className="pt-1 text-xs text-ink-500">
                          Ops cost: {formatRp(totalOperationalCost(order))}
                        </p>
                      </div>
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Dibuat</p>
                      <AdminAuditMeta
                        date={order.CreatedDate}
                        actorName={order.created_by_name}
                        fallbackActor={order.nama_customer || 'Checkout pelanggan'}
                      />
                    </div>

                    <div className="admin-table-cell">
                      <p className="admin-mobile-label">Diperbarui</p>
                      <AdminAuditMeta
                        date={order.UpdatedDate}
                        actorName={order.updated_by_name}
                        fallbackActor="Belum ada update admin"
                      />
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        <AdminPagination
          currentPage={currentPage}
          lastPage={lastPage}
          isBusy={isFetching}
          onPrev={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
          onNext={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
        />
      </AdminPanel>
    </section>
  )
}
