import ProductCard from './ProductCard'

export default function ProductGrid({ products = [], className = '' }) {
  return (
    <div className={`grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${className}`.trim()}>
      {products.filter(Boolean).map((product) => (
        <ProductCard key={product.id_produk} produk={product} />
      ))}
    </div>
  )
}
