import { Link } from 'react-router-dom'
import PageContainer from './PageContainer'
import Badge from './Badge'
import BrandLogo from './BrandLogo'

const TRUST_POINTS = [
  '100% produk original',
  'Cari produk tanpa muter lama',
  'Checkout lebih cepat',
]

export default function AuthShell({
  eyebrow,
  title,
  description,
  sideTitle,
  sideDescription,
  footer,
  children,
}) {
  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fcf8f7_0%,#fffdfc_35%,#f3ecea_100%)] py-8 sm:py-10">
      <PageContainer>
        <div className="grid overflow-hidden rounded-[2rem] border border-surface-200 bg-white shadow-card lg:grid-cols-[0.95fr_1.05fr]">
          <aside className="relative overflow-hidden bg-[linear-gradient(150deg,#2b2527_0%,#5e5358_52%,#b4546c_100%)] px-6 py-8 text-white sm:px-8 sm:py-10 lg:px-10 lg:py-12">
            <div className="absolute -left-10 top-12 h-40 w-40 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute bottom-0 right-0 h-56 w-56 rounded-full bg-brand-200/18 blur-3xl" />

            <Link to="/" className="relative z-10 inline-flex items-center gap-3">
              <div className="rounded-[1.5rem] bg-white px-3 py-2 shadow-[0_16px_34px_rgba(255,255,255,0.12)]">
                <BrandLogo size="sm" className="h-12" />
              </div>
            </Link>

            <div className="relative z-10 mt-10 lg:mt-14">
              <Badge variant="neutral" className="border-white/20 bg-white/10 text-white">
                {eyebrow}
              </Badge>
              <h1 className="mt-5 max-w-md font-display text-4xl font-bold leading-[1.02] sm:text-5xl">{sideTitle}</h1>
              <p className="mt-4 max-w-md text-[15px] leading-8 text-white/80 sm:text-base">{sideDescription}</p>
            </div>

            <div className="relative z-10 mt-8 grid gap-3 lg:mt-12">
              {TRUST_POINTS.map((point) => (
                <div
                  key={point}
                  className="rounded-[1.5rem] border border-white/10 bg-white/10 px-4 py-4 backdrop-blur"
                >
                  <p className="text-sm font-semibold text-white">{point}</p>
                </div>
              ))}
            </div>
          </aside>

          <section className="bg-[linear-gradient(180deg,#ffffff_0%,#fcf8f7_100%)] px-6 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
            <div className="mx-auto max-w-xl">
              <p className="eyebrow">{eyebrow}</p>
              <h2 className="heading-display mt-3 max-w-lg">{title}</h2>
              <p className="body-muted mt-4 max-w-lg">{description}</p>

              <div className="mt-8">{children}</div>

              {footer && <div className="mt-8 border-t border-surface-200 pt-6">{footer}</div>}
            </div>
          </section>
        </div>
      </PageContainer>
    </div>
  )
}
