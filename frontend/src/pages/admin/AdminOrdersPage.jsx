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
  ADMIN_TABLE_CONTROL_CLASS,
  ADMIN_SELECT_CLASS,
  AdminAuditMeta,
  AdminEditorSection,
  AdminEmptyState,
  AdminFormActions,
  AdminReadonlyField,
  AdminPageHeader,
  AdminPagination,
  AdminPanel,
  AdminSearchField,
  AdminSectionHeader,
  AdminStatCard,
  AdminNote,
  AdminStatusBadge,
  AdminTableActionButton,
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
  const [selectedOrderId, setSelectedOrderId] = useState(null)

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
  const effectiveSelectedOrderId = rows.some((order) => order.id_pesanan === selectedOrderId)
    ? selectedOrderId
    : (rows[0]?.id_pesanan ?? null)
  const selectedOrder = useMemo(
    () => rows.find((order) => order.id_pesanan === effectiveSelectedOrderId) || null,
    [effectiveSelectedOrderId, rows]
  )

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
    const sourceOrder = rows.find((order) => order.id_pesanan === orderId)
    if (!sourceOrder) return

    setDrafts((current) => ({
      ...current,
      [orderId]: {
        ...getDraft(sourceOrder),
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

  const selectedDraft = selectedOrder ? getDraft(selectedOrder) : null
  const selectedOrderStatusMeta = selectedOrder ? getOrderStatusMeta(selectedOrder.status_pesanan) : null
  const selectedPaymentStatusMeta = selectedOrder ? getPaymentStatusMeta(selectedOrder.status_bayar) : null
  const paymentManagedByGateway = selectedOrder ? isMidtransManagedOrder(selectedOrder) : false

  return (
    <section className="admin-page">
      <AdminPageHeader
        kicker="Pantauan pesanan"
        title="Kelola pesanan"
        note="Tabel dipakai khusus untuk scan cepat. Detail status, resi, dan biaya operasional ada di panel samping supaya layar tidak sumpek."
        meta={`${total} pesanan`}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <AdminStatCard label="Total pesanan" value={isLoading ? '...' : total} />
        <AdminStatCard label="Butuh pembayaran" value={isLoading ? '...' : pendingCount} />
        <AdminStatCard label="Sudah dibayar" value={isLoading ? '...' : paidCount} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_25rem]">
        <AdminPanel>
          <div className="border-b border-surface-200 px-4 py-4">
            <div className="admin-toolbar-grid">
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
          </div>

          {isFetching && !isLoading && (
            <div className="border-b border-surface-200 px-4 py-3">
              <InlineLoader label="Memperbarui daftar pesanan..." />
            </div>
          )}

          {isError && (
            <div className="border-b border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-600">
              {resolveErrorMessage(error, 'Data pesanan belum bisa dimuat.')}
            </div>
          )}

          <div className="px-4 py-4">
            <div className="admin-table-shell">
              <div className="admin-table-head xl:grid-cols-[1.05fr_0.95fr_0.8fr_0.85fr_0.8fr]">
                <span className="admin-table-label">Pesanan</span>
                <span className="admin-table-label">Pembeli</span>
                <span className="admin-table-label">Status</span>
                <span className="admin-table-label">Total</span>
                <span className="admin-table-label">Aktivitas</span>
              </div>

              <div className="admin-table-body">
                {isLoading ? (
                  <div className="px-4 py-8">
                    <InlineLoader label="Memuat data pesanan..." />
                  </div>
                ) : rows.length === 0 ? (
                  <AdminEmptyState title="Belum ada pesanan" description="Belum ada pesanan yang cocok dengan filter ini." />
                ) : (
                  rows.map((order) => {
                    const orderStatusMeta = getOrderStatusMeta(order.status_pesanan)
                    const paymentStatusMeta = getPaymentStatusMeta(order.status_bayar)

                    return (
                      <button
                        key={order.id_pesanan}
                        type="button"
                        onClick={() => setSelectedOrderId(order.id_pesanan)}
                        className={`admin-table-row w-full text-left xl:grid-cols-[1.05fr_0.95fr_0.8fr_0.85fr_0.8fr] xl:items-start ${
                          effectiveSelectedOrderId === order.id_pesanan ? 'bg-brand-50/50 ring-1 ring-inset ring-brand-200' : ''
                        }`}
                      >
                        <div className="admin-table-cell">
                          <p className="admin-mobile-label">Pesanan</p>
                          <p className="admin-row-title">{order.kode_pesanan}</p>
                          <p className="admin-row-subtitle mt-1">{order.kode_midtrans || (order.channel_pembayaran || order.gateway_pembayaran || 'Pembayaran manual')}</p>
                        </div>

                        <div className="admin-table-cell">
                          <p className="admin-mobile-label">Pembeli</p>
                          <p className="admin-row-title">{order.nama_customer || '-'}</p>
                          <p className="admin-row-subtitle mt-1 break-all">{order.email_customer || '-'}</p>
                        </div>

                        <div className="admin-table-cell">
                          <p className="admin-mobile-label">Status</p>
                          <div className="admin-status-cluster">
                            <AdminStatusBadge variant={orderStatusMeta.variant}>{orderStatusMeta.label}</AdminStatusBadge>
                            <AdminStatusBadge variant={paymentStatusMeta.variant}>{paymentStatusMeta.label}</AdminStatusBadge>
                          </div>
                          <p className="admin-row-subtitle mt-2">
                            {order.no_resi ? `Resi: ${order.no_resi}` : 'Belum ada resi'}
                          </p>
                        </div>

                        <div className="admin-table-cell">
                          <p className="admin-mobile-label">Total</p>
                          <p className="admin-row-title">{formatRp(order.total_harga)}</p>
                          <p className="admin-row-subtitle mt-1">
                            {order.detail?.length || 0} item | Ops {formatRp(totalOperationalCost(order))}
                          </p>
                        </div>

                        <div className="admin-table-cell">
                          <p className="admin-mobile-label">Aktivitas</p>
                          <AdminAuditMeta
                            date={order.UpdatedDate || order.CreatedDate}
                            actorName={order.updated_by_name}
                            fallbackActor={order.nama_customer || 'Checkout pelanggan'}
                          />
                        </div>
                      </button>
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
          </div>
        </AdminPanel>

        <AdminPanel className="admin-editor-panel">
          <div className="admin-panel-section">
            <AdminSectionHeader
              title={selectedOrder ? 'Detail pesanan' : 'Pilih pesanan'}
              description={selectedOrder ? 'Edit status dan biaya tanpa memenuhi tabel utama.' : 'Klik satu baris di tabel untuk membuka detail lengkap.'}
              action={selectedOrder ? <AdminStatusBadge variant="soft">Pesanan terpilih</AdminStatusBadge> : null}
            />
          </div>

          {!selectedOrder || !selectedDraft ? (
            <AdminEmptyState title="Belum ada pesanan terpilih" description="Pilih satu pesanan dari tabel di kiri untuk melihat detail dan melakukan update." />
          ) : (
            <>
              <div className="admin-form-grid">
                <AdminNote title="Ringkasan pesanan">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="admin-row-title">{selectedOrder.kode_pesanan}</p>
                      <p className="admin-row-subtitle mt-1 break-all">{selectedOrder.nama_customer || '-'} | {selectedOrder.email_customer || '-'}</p>
                    </div>
                    <div className="admin-status-cluster justify-start">
                      {selectedOrderStatusMeta && <AdminStatusBadge variant={selectedOrderStatusMeta.variant}>{selectedOrderStatusMeta.label}</AdminStatusBadge>}
                      {selectedPaymentStatusMeta && <AdminStatusBadge variant={selectedPaymentStatusMeta.variant}>{selectedPaymentStatusMeta.label}</AdminStatusBadge>}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <AdminReadonlyField label="Total dibayar" value={formatRp(selectedOrder.total_harga)} />
                    <AdminReadonlyField label="Subtotal produk" value={formatRp(selectedOrder.subtotal)} />
                    <AdminReadonlyField label="Ongkir customer" value={formatRp(selectedOrder.ongkir)} />
                    <AdminReadonlyField label="Diskon voucher" value={selectedOrder.diskon ? `-${formatRp(selectedOrder.diskon)}` : formatRp(0)} />
                    <AdminReadonlyField label="Channel bayar" value={selectedOrder.channel_pembayaran || selectedOrder.gateway_pembayaran || '-'} />
                    <AdminReadonlyField label="Jumlah item" value={selectedOrder.detail?.length || 0} />
                    <AdminReadonlyField label="Nomor resi" value={selectedDraft.shipping_receipt_number || '-'} />
                    <AdminReadonlyField
                      label="Status draft"
                      value={hasChanges(selectedOrder) ? 'Ada perubahan belum disimpan' : 'Sudah sinkron'}
                      helper={paymentManagedByGateway ? 'Status pembayaran mengikuti gateway' : 'Status pembayaran masih bisa diubah manual'}
                    />
                  </div>
                </AdminNote>

                <AdminEditorSection
                  title="Status operasional"
                  description="Ubah hanya status yang memang dibutuhkan operasional. Pembayaran gateway tetap mengikuti sinkronisasi sistem."
                >
                  <div className="grid gap-3">
                    <select
                      value={selectedDraft.status}
                      onChange={(event) => updateDraft(selectedOrder.id_pesanan, { status: event.target.value })}
                      className={ADMIN_TABLE_CONTROL_CLASS}
                      disabled={saveMutation.isPending}
                    >
                      {ORDER_STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>

                    <select
                      value={selectedDraft.payment_status}
                      onChange={(event) => updateDraft(selectedOrder.id_pesanan, { payment_status: event.target.value })}
                      className={ADMIN_TABLE_CONTROL_CLASS}
                      disabled={saveMutation.isPending || paymentManagedByGateway}
                    >
                      {PAYMENT_STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>

                    {paymentManagedByGateway && (
                      <p className="text-xs leading-5 text-ink-500">
                        Status bayar Midtrans dikunci dari gateway. Gunakan sinkronisasi pembayaran, bukan ubah manual.
                      </p>
                    )}
                  </div>
                </AdminEditorSection>

                <AdminEditorSection
                  title="Pengiriman"
                  description="Simpan nomor resi dan link tracking hanya jika sudah benar-benar siap dipakai tim operasional atau customer service."
                >
                  <div className="grid gap-3">
                    <Input
                      value={selectedDraft.shipping_receipt_number}
                      onChange={(event) => updateDraft(selectedOrder.id_pesanan, { shipping_receipt_number: event.target.value })}
                      placeholder="Nomor resi / AWB"
                      disabled={saveMutation.isPending}
                      className={ADMIN_TABLE_CONTROL_CLASS}
                    />
                    <Input
                      value={selectedDraft.shipping_tracking_url}
                      onChange={(event) => updateDraft(selectedOrder.id_pesanan, { shipping_tracking_url: event.target.value })}
                      placeholder="Link tracking opsional"
                      disabled={saveMutation.isPending}
                      className={ADMIN_TABLE_CONTROL_CLASS}
                    />
                  </div>
                </AdminEditorSection>

                <AdminEditorSection
                  title="Biaya operasional"
                  description="Isi komponen biaya seperlunya untuk menjaga margin dan laporan tetap rapi tanpa menambah noise di tabel pesanan."
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={selectedDraft.payment_gateway_fee}
                      onChange={(event) => updateDraft(selectedOrder.id_pesanan, { payment_gateway_fee: event.target.value })}
                      placeholder="Fee gateway"
                      disabled={saveMutation.isPending}
                      className={ADMIN_TABLE_CONTROL_CLASS}
                    />
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={selectedDraft.shipping_subsidy_cost}
                      onChange={(event) => updateDraft(selectedOrder.id_pesanan, { shipping_subsidy_cost: event.target.value })}
                      placeholder="Subsidi ongkir"
                      disabled={saveMutation.isPending}
                      className={ADMIN_TABLE_CONTROL_CLASS}
                    />
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={selectedDraft.packaging_cost}
                      onChange={(event) => updateDraft(selectedOrder.id_pesanan, { packaging_cost: event.target.value })}
                      placeholder="Packaging"
                      disabled={saveMutation.isPending}
                      className={ADMIN_TABLE_CONTROL_CLASS}
                    />
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={selectedDraft.other_operational_cost}
                      onChange={(event) => updateDraft(selectedOrder.id_pesanan, { other_operational_cost: event.target.value })}
                      placeholder="Operasional lain"
                      disabled={saveMutation.isPending}
                      className={ADMIN_TABLE_CONTROL_CLASS}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <AdminReadonlyField
                      label="Total biaya operasional"
                      value={formatRp(
                        Number(selectedDraft.payment_gateway_fee || 0)
                        + Number(selectedDraft.shipping_subsidy_cost || 0)
                        + Number(selectedDraft.packaging_cost || 0)
                        + Number(selectedDraft.other_operational_cost || 0)
                      )}
                      helper="Dipakai untuk baca margin bersih dan laporan profit"
                    />
                  </div>
                </AdminEditorSection>

                <AdminEditorSection title="Audit">
                  <div className="grid gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">Dibuat</p>
                      <div className="mt-2">
                        <AdminAuditMeta
                          date={selectedOrder.CreatedDate}
                          actorName={selectedOrder.created_by_name}
                          fallbackActor={selectedOrder.nama_customer || 'Checkout pelanggan'}
                        />
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">Diperbarui</p>
                      <div className="mt-2">
                        <AdminAuditMeta
                          date={selectedOrder.UpdatedDate}
                          actorName={selectedOrder.updated_by_name}
                          fallbackActor="Belum ada update admin"
                        />
                      </div>
                    </div>
                  </div>
                </AdminEditorSection>
              </div>

              <AdminFormActions
                title="Simpan perubahan pesanan"
                note="Status operasional, resi, dan biaya di panel ini akan diperbarui sekaligus."
                primaryAction={(
                  <AdminTableActionButton
                    tone="primary"
                    className="w-full justify-center sm:w-auto"
                    iconLeft={<Save size={14} />}
                    onClick={() => handleSave(selectedOrder)}
                    disabled={saveMutation.isPending || !hasChanges(selectedOrder)}
                  >
                    {saveMutation.isPending ? 'Menyimpan...' : 'Simpan perubahan pesanan'}
                  </AdminTableActionButton>
                )}
              />
            </>
          )}
        </AdminPanel>
      </div>
    </section>
  )
}
