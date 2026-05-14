
// ============================================================
// FILE: src/store/cartStore.js
// ============================================================
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const toPositiveInteger = (value, fallback = 0) => {
  const normalized = Number(value)

  if (!Number.isFinite(normalized)) return fallback

  return Math.max(0, Math.floor(normalized))
}

const resolveKnownStock = (product, shade, existingItem = null) => {
  const nextStock = shade?.stok ?? product?.stok ?? existingItem?.stok_tersedia

  return toPositiveInteger(nextStock, 0)
}

const clampQuantity = (quantity, knownStock = 0) => {
  const normalizedQuantity = Math.max(1, toPositiveInteger(quantity, 1))

  if (knownStock > 0) {
    return Math.min(normalizedQuantity, knownStock)
  }

  return normalizedQuantity
}

export const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],       // [{id_produk, nama, harga, foto, shade, jumlah}]
      count: 0,

      addItem: (product, shade = null, jumlah = 1) => {
        const items = get().items
        const key   = `${product.id_produk}-${shade?.id_shade ?? 'none'}`
        const idx   = items.findIndex(
          i => `${i.id_produk}-${i.id_shade ?? 'none'}` === key
        )
        const existingItem = idx >= 0 ? items[idx] : null
        const knownStock = resolveKnownStock(product, shade, existingItem)

        let newItems
        if (idx >= 0) {
          newItems = items.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  harga: shade?.harga ?? product.harga,
                  harga_coret: product.harga_coret,
                  foto: shade?.foto_utama ?? product.foto_utama,
                  slug: product.slug,
                  nama_shade: shade?.nama_shade ?? item.nama_shade,
                  stok_tersedia: knownStock,
                  jumlah: clampQuantity(item.jumlah + jumlah, knownStock),
                }
              : item
          )
        } else {
          newItems = [...items, {
            id_produk:   product.id_produk,
            nama_produk: product.nama_produk,
            harga:       shade?.harga ?? product.harga,
            harga_coret: product.harga_coret,
            foto:        shade?.foto_utama ?? product.foto_utama,
            slug:        product.slug,
            id_shade:    shade?.id_shade ?? null,
            nama_shade:  shade?.nama_shade ?? null,
            stok_tersedia: knownStock,
            jumlah:       clampQuantity(jumlah, knownStock),
          }]
        }

        set({ items: newItems, count: newItems.reduce((a, i) => a + i.jumlah, 0) })
      },

      removeItem: (id_produk, id_shade = null) => {
        const key      = `${id_produk}-${id_shade ?? 'none'}`
        const newItems = get().items.filter(
          i => `${i.id_produk}-${i.id_shade ?? 'none'}` !== key
        )
        set({ items: newItems, count: newItems.reduce((a, i) => a + i.jumlah, 0) })
      },

      updateQty: (id_produk, id_shade = null, jumlah) => {
        const key      = `${id_produk}-${id_shade ?? 'none'}`
        const newItems = get().items.map(i =>
          `${i.id_produk}-${i.id_shade ?? 'none'}` === key
            ? { ...i, jumlah: clampQuantity(jumlah, toPositiveInteger(i.stok_tersedia, 0)) }
            : i
        ).filter(i => i.jumlah > 0)
        set({ items: newItems, count: newItems.reduce((a, i) => a + i.jumlah, 0) })
      },

      replaceItems: (items = []) => {
        const normalizedItems = Array.isArray(items)
          ? items
            .filter((item) => item && item.id_produk)
            .map((item) => ({
              ...item,
              jumlah: clampQuantity(item.jumlah, toPositiveInteger(item.stok_tersedia, 0)),
            }))
            .filter((item) => item.jumlah > 0)
          : []

        set({
          items: normalizedItems,
          count: normalizedItems.reduce((sum, item) => sum + item.jumlah, 0),
        })
      },

      clearCart: () => set({ items: [], count: 0 }),

      getTotal: () =>
        get().items.reduce((sum, i) => sum + i.harga * i.jumlah, 0),
    }),
    {
      name: 'glamora-cart',
    }
  )
)
