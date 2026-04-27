
// ============================================================
// FILE: src/store/cartStore.js
// ============================================================
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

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

        let newItems
        if (idx >= 0) {
          newItems = items.map((item, i) =>
            i === idx ? { ...item, jumlah: item.jumlah + jumlah } : item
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
            jumlah,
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
            ? { ...i, jumlah }
            : i
        ).filter(i => i.jumlah > 0)
        set({ items: newItems, count: newItems.reduce((a, i) => a + i.jumlah, 0) })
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
