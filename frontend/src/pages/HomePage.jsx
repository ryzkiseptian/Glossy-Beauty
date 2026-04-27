import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Swiper, SwiperSlide } from 'swiper/react'
import { Autoplay, Pagination } from 'swiper/modules'
import { ArrowRight, CheckCircle2, ShieldCheck, Truck } from 'lucide-react'
import 'swiper/css'
import 'swiper/css/pagination'
import { getProduk, getProdukBaru, getProdukUnggulan } from '../services/produk'
import ProductGrid from '../components/product/ProductGrid'
import Button from '../components/ui/Button'
import PageContainer from '../components/ui/PageContainer'
import SectionHeading from '../components/ui/SectionHeading'
import Badge from '../components/ui/Badge'

const HERO_BANNERS = [
  {
    eyebrow: 'Signature edit',
    title: 'Makeup essentials dengan hasil akhir yang polished dan elegan.',
    description: 'Kurasi produk untuk rutinitas harian yang terasa ringan, terlihat rapi, dan tetap modern di setiap detail.',
    primaryLabel: 'Shop the edit',
    primaryTo: '/katalog',
    secondaryLabel: 'New arrivals',
    secondaryTo: '/katalog?sort=terbaru',
    gradient: 'from-[#f1e4e7] via-[#fbf7f6] to-[#fcf8f7]',
    accent: 'from-[#cf9aa8] to-[#b4546c]',
    floating: 'Signature selection',
    backgroundImage: '/images/Hero/glow-hero.jpg',
    backgroundPosition: 'center center',
    backgroundSize: 'cover',
  },
  {
    eyebrow: 'Complexion edit',
    title: 'Base makeup dengan shade yang lebih presisi dan finish yang seimbang.',
    description: 'Cushion dan foundation terkurasi untuk tampilan complexion yang halus, natural, dan nyaman dipakai sepanjang hari.',
    primaryLabel: 'Find your shade',
    primaryTo: '/katalog?kategori=cushion',
    secondaryLabel: 'View complexion',
    secondaryTo: '/katalog?kategori=foundation',
    gradient: 'from-[#eee4e1] via-[#fbf7f5] to-[#fcf8f7]',
    accent: 'from-[#c7a5ad] to-[#b4546c]',
    floating: 'Complexion focus',
    backgroundImage: '/images/Hero/foundation-hero.jpg',
    backgroundPosition: '60% center',
    backgroundSize: '112%',
  },
  {
    eyebrow: 'Finishing edit',
    title: 'Sentuhan akhir yang menjaga makeup tetap refined lebih lama.',
    description: 'Lip product dan setting spray pilihan untuk melengkapi tampilan dengan hasil akhir yang rapi, ringan, dan tahan lebih lama.',
    primaryLabel: 'Explore lip edit',
    primaryTo: '/katalog?kategori=lip',
    secondaryLabel: 'View setting spray',
    secondaryTo: '/katalog?kategori=setting-spray',
    gradient: 'from-[#f2e7e6] via-[#faf6f4] to-[#fcf8f7]',
    accent: 'from-[#c28c98] to-[#b4546c]',
    floating: 'Final refinement',
    backgroundImage: '/images/Hero/setting-spray-hero.jpg',
    backgroundPosition: 'center center',
  },
]

const TRUST_POINTS = [
  {
    icon: ShieldCheck,
    title: 'Original selection',
    description: 'Produk dari brand terpercaya dengan kualitas yang lebih konsisten untuk pemakaian harian.',
  },
  {
    icon: Truck,
    title: 'Secured packing',
    description: 'Setiap pesanan dikemas rapi agar sampai dalam kondisi yang tetap baik.',
  },
  {
    icon: CheckCircle2,
    title: 'Curated to compare',
    description: 'Produk ditata lebih jelas agar pilihan terasa lebih mudah dan terarah.',
  },
]

function SkeletonBlock({ className = '' }) {
  return <div className={`skeleton rounded-[1.75rem] ${className}`.trim()} />
}

export default function HomePage() {
  const { data: featuredProducts = [], isLoading: isFeaturedLoading } = useQuery({
    queryKey: ['produk-unggulan'],
    queryFn: getProdukUnggulan,
    staleTime: 1000 * 60 * 5,
  })

  const { data: newestProducts = [], isLoading: isNewestLoading } = useQuery({
    queryKey: ['produk-baru'],
    queryFn: getProdukBaru,
    staleTime: 1000 * 60 * 5,
  })

  const { data: favoriteCollection, isLoading: isFavoriteLoading } = useQuery({
    queryKey: ['koleksi-favorit'],
    queryFn: () => getProduk({ sort: 'termahal', page: 1, per_page: 8 }),
    staleTime: 1000 * 60 * 5,
  })

  const favoriteProducts = favoriteCollection?.data || []

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fcf8f7_0%,#fffdfc_32%,#f3ecea_100%)] pb-16">
      <PageContainer className="pt-6">
        <section className="min-h-[30rem] overflow-hidden rounded-[2rem] border border-surface-200 shadow-card sm:min-h-[32rem] lg:min-h-[34rem]">
          <Swiper
            modules={[Autoplay, Pagination]}
            autoplay={{ delay: 5000, disableOnInteraction: false }}
            pagination={{ clickable: true }}
            loop
            className="h-full min-h-[inherit] overflow-hidden rounded-[inherit] bg-[linear-gradient(180deg,rgba(252,248,247,0.94)_0%,rgba(243,236,234,0.82)_100%)] [&_.swiper-pagination]:!bottom-4 [&_.swiper-pagination-bullet]:!h-2 [&_.swiper-pagination-bullet]:!w-2 [&_.swiper-pagination-bullet]:!bg-brand-200/80 [&_.swiper-pagination-bullet-active]:!w-6 [&_.swiper-pagination-bullet-active]:!rounded-full [&_.swiper-pagination-bullet-active]:!bg-brand-500 [&_.swiper-slide]:!h-auto [&_.swiper-slide]:min-h-[inherit] [&_.swiper-wrapper]:h-full"
          >
            {HERO_BANNERS.map((banner) => (
              <SwiperSlide key={banner.title} className="h-full min-h-[inherit]">
                <div className={`relative h-full min-h-[inherit] overflow-hidden bg-gradient-to-br ${banner.gradient}`}>
                  <div
                    className="absolute inset-0 scale-[1.02] bg-cover bg-no-repeat opacity-100"
                    style={{
                      backgroundImage: `url(${banner.backgroundImage})`,
                      backgroundPosition: banner.backgroundPosition || 'center',
                      backgroundSize: banner.backgroundSize || 'cover',
                      filter: 'saturate(1.1) contrast(1.06)',
                    }}
                  />
                  <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(252,248,247,0.58)_0%,rgba(252,248,247,0.2)_42%,rgba(43,37,39,0.18)_100%)] lg:hidden" />
                  <div className="absolute inset-0 hidden lg:block bg-[linear-gradient(90deg,rgba(252,248,247,0.76)_0%,rgba(252,248,247,0.4)_28%,rgba(252,248,247,0.08)_56%,rgba(43,37,39,0.08)_100%)]" />
                  <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(45,27,53,0.08)_0%,transparent_34%,rgba(255,255,255,0.06)_100%)]" />

                  <div className="grid min-h-[inherit] h-full content-start gap-10 px-6 pb-20 pt-10 sm:px-8 lg:grid-cols-1 lg:px-12 lg:pb-24 lg:pt-14">
                    <div className="relative z-10 max-w-3xl p-5 sm:p-6 lg:max-w-[43rem] lg:px-2 lg:py-4">
                      <div className="pointer-events-none absolute inset-x-0 top-2 h-[76%] rounded-[2.5rem] bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.18),rgba(255,255,255,0.06)_40%,transparent_78%)] blur-2xl lg:-left-6 lg:right-20 lg:top-0 lg:h-[72%]" />
                      <Badge variant="primary" className="mb-5 bg-white/94 shadow-[0_10px_24px_rgba(255,255,255,0.16)]">
                        {banner.eyebrow}
                      </Badge>
                      <h1 className="heading-hero relative max-w-3xl text-balance drop-shadow-[0_10px_20px_rgba(255,255,255,0.12)]">
                        {banner.title}
                      </h1>
                      <p className="body-copy relative mt-5 max-w-xl">
                        {banner.description}
                      </p>

                      <div className="relative mt-8 flex flex-wrap gap-3">
                        <Button
                          as={Link}
                          to={banner.primaryTo}
                          size="lg"
                          iconRight={<ArrowRight size={16} />}
                          className="shadow-[0_20px_40px_rgba(180,84,108,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.03]"
                        >
                          {banner.primaryLabel}
                        </Button>
                        <Button
                          as={Link}
                          to={banner.secondaryTo}
                          variant="secondary"
                          size="lg"
                          className="border-white/60 bg-white/86 shadow-[0_16px_30px_rgba(255,255,255,0.18)] hover:border-white/80 hover:bg-white"
                        >
                          {banner.secondaryLabel}
                        </Button>
                      </div>

                      <div className="relative mt-8 flex flex-wrap gap-3">
                        <Badge variant="neutral" className="bg-white/88 backdrop-blur-sm">
                          Rated 4.8/5 by customers
                        </Badge>
                        <Badge variant="success" className="bg-white/88 backdrop-blur-sm">
                          Free shipping min. Rp 99.000
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
        </section>
      </PageContainer>

      <PageContainer className="pt-10">
        <section className="grid gap-4 lg:grid-cols-3">
          {TRUST_POINTS.map((item) => {
            const Icon = item.icon

            return (
              <div
                key={item.title}
                className="rounded-[1.75rem] border border-surface-200 bg-white/90 p-6 shadow-soft"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface-100 text-brand-600">
                  <Icon size={20} />
                </div>
                <h2 className="text-lg font-bold text-ink-900">{item.title}</h2>
                <p className="body-muted mt-2">{item.description}</p>
              </div>
            )
          })}
        </section>
      </PageContainer>

      <PageContainer className="pt-12">
        <section>
          <SectionHeading
            eyebrow="Pilihan favorit"
            title="Produk yang paling sering masuk keranjang"
            description="Pilihan yang paling sering dilihat, disimpan, dan dipilih kembali."
            actionLabel="Lihat semua"
            actionTo="/katalog?sort=terbaru"
          />

          <div className="mt-6">
            {isFeaturedLoading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <SkeletonBlock key={index} className="h-[24rem]" />
                ))}
              </div>
            ) : (
              <ProductGrid products={featuredProducts.slice(0, 4)} />
            )}
          </div>
        </section>
      </PageContainer>

      <PageContainer className="pt-12">
        <section className="overflow-hidden rounded-[2rem] border border-surface-200 bg-white shadow-card">
          <div className="grid gap-0 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="relative overflow-hidden px-6 py-10 text-white sm:px-8 lg:px-10">
              <div
                className="absolute inset-0 bg-cover bg-center bg-no-repeat"
                style={{ backgroundImage: "url('/images/Sections/grow.jpg')" }}
              />
              <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(43,37,39,0.92)_0%,rgba(94,83,88,0.76)_44%,rgba(180,84,108,0.72)_100%)]" />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.2),transparent_42%)]" />

              <div className="relative z-10">
                <Badge variant="neutral" className="border-white/20 bg-white/10 text-white">
                  Curated categories
                </Badge>
                <h2 className="mt-5 max-w-xl font-display text-3xl font-bold leading-[1.08] sm:text-[2.65rem]">
                  Temukan kategori yang disusun untuk pilihan yang lebih cepat dan lebih tepat.
                </h2>
                <p className="mt-4 max-w-xl text-[15px] leading-8 text-white/80 sm:text-base">
                  Dari complexion hingga finishing, setiap kategori ditata agar lebih mudah dipilih sebelum checkout.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Button as={Link} to="/katalog" variant="secondary" className="border-white/30 bg-white text-brand-600 hover:bg-surface-50">
                    Lihat kategori
                  </Button>
                  <Button as={Link} to="/checkout" variant="ghost" className="bg-white/10 text-white hover:bg-white/20">
                    Checkout
                  </Button>
                </div>
              </div>
            </div>

            <div className="grid gap-px bg-surface-200 sm:grid-cols-2">
              {[
                {
                  title: 'Complexion',
                  desc: 'Base makeup yang mudah dibandingkan untuk hasil akhir yang halus.',
                  to: '/katalog?kategori=cushion',
                  tone: 'from-[#fcf6f5] to-white',
                },
                {
                  title: 'Lip Picks',
                  desc: 'Pilihan warna untuk daily look dan touch-up.',
                  to: '/katalog?kategori=lip',
                  tone: 'from-[#fdf5f7] to-white',
                },
                {
                  title: 'Mascara',
                  desc: 'Pilihan praktis untuk tampilan mata yang lebih tegas.',
                  to: '/katalog?kategori=mascara',
                  tone: 'from-[#faf6f4] to-white',
                },
                {
                  title: 'Setting Spray',
                  desc: 'Membantu makeup tetap rapi lebih lama.',
                  to: '/katalog?kategori=setting-spray',
                  tone: 'from-[#f8f2f3] to-white',
                },
              ].map((item) => (
                <Link
                  key={item.title}
                  to={item.to}
                  className={`group relative overflow-hidden bg-gradient-to-br p-6 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_34px_rgba(180,84,108,0.08)] ${item.tone}`}
                >
                  <div className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(180,84,108,0.24),rgba(180,84,108,0))]" />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(180,84,108,0.08),transparent_48%)] opacity-70 transition duration-300 group-hover:opacity-100" />

                  <div className="relative z-10">
                    <p className="text-lg font-bold text-ink-900">{item.title}</p>
                    <p className="body-muted mt-2">{item.desc}</p>
                    <div className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand-600">
                      Lihat produk
                      <ArrowRight size={15} className="transition group-hover:translate-x-1" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </PageContainer>

      <PageContainer className="pt-12">
        <section>
          <SectionHeading
            eyebrow="Paling dicari"
            title="Favorit yang paling sering dicari"
            description="Pilihan favorit yang tampil lebih ringkas untuk memudahkan perbandingan."
            actionLabel="Lihat favorit"
            actionTo="/katalog?sort=termahal"
          />

          <div className="mt-6">
            {isFavoriteLoading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <SkeletonBlock key={index} className="h-[24rem]" />
                ))}
              </div>
            ) : (
              <ProductGrid products={favoriteProducts.slice(0, 4)} />
            )}
          </div>
        </section>
      </PageContainer>

      <PageContainer className="pt-12">
        <section>
          <SectionHeading
            eyebrow="Baru masuk"
            title="Produk baru yang siap kamu lihat lebih dulu"
            description="Lihat produk terbaru yang baru masuk ke koleksi Glossy."
            actionLabel="Lihat yang baru"
            actionTo="/katalog?sort=terbaru"
          />

          <div className="mt-6">
            {isNewestLoading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <SkeletonBlock key={index} className="h-[24rem]" />
                ))}
              </div>
            ) : (
              <ProductGrid products={newestProducts.slice(0, 4)} />
            )}
          </div>
        </section>
      </PageContainer>
    </div>
  )
}
