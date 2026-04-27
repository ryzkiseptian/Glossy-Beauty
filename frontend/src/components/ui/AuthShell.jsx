import { Link } from 'react-router-dom'
import PageContainer from './PageContainer'
import Badge from './Badge'
import BrandLogo from './BrandLogo'

const TRUST_POINTS = [
  'Pilihan brand dengan kualitas yang terjaga',
  'Kurasi yang lebih rapi untuk dipilih',
  'Checkout yang lebih ringkas saat kamu siap',
]

export default function AuthShell({
  eyebrow,
  title,
  description,
  sideTitle,
  sideDescription,
  sideImage = '',
  sideImagePosition = 'center center',
  sideImagePositionMobile = '',
  sideImagePositionDesktop = '',
  sideImageSize = 'cover',
  sideOverlayClass = 'bg-[linear-gradient(150deg,rgba(43,37,39,0.76)_0%,rgba(94,83,88,0.58)_52%,rgba(180,84,108,0.5)_100%)]',
  footer,
  children,
}) {
  const mobilePosition = sideImagePositionMobile || sideImagePosition
  const desktopPosition = sideImagePositionDesktop || sideImagePosition

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fcf8f7_0%,#fffdfc_35%,#f3ecea_100%)] py-8 sm:py-10">
      <PageContainer>
        <div className="grid overflow-hidden rounded-[2rem] border border-surface-200 bg-white shadow-card lg:grid-cols-[0.95fr_1.05fr]">
          <aside className="relative overflow-hidden bg-[#2b2527] px-6 py-8 text-white sm:px-8 sm:py-10 lg:px-10 lg:py-12">
            {sideImage ? (
              <>
                <div
                  className="absolute inset-0 scale-[1.02] bg-cover bg-no-repeat lg:hidden"
                  style={{
                    backgroundImage: `url(${sideImage})`,
                    backgroundPosition: mobilePosition,
                    backgroundSize: sideImageSize,
                    filter: 'saturate(1.04) contrast(1.02)',
                  }}
                />
                <div
                  className="absolute inset-0 hidden scale-[1.02] bg-cover bg-no-repeat lg:block"
                  style={{
                    backgroundImage: `url(${sideImage})`,
                    backgroundPosition: desktopPosition,
                    backgroundSize: sideImageSize,
                    filter: 'saturate(1.04) contrast(1.02)',
                  }}
                />
                <div className={`absolute inset-0 ${sideOverlayClass}`} />
              </>
            ) : (
              <div className="absolute inset-0 bg-[linear-gradient(150deg,#2b2527_0%,#5e5358_52%,#b4546c_100%)]" />
            )}
            <div className="absolute -left-10 top-12 h-40 w-40 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute bottom-0 right-0 h-56 w-56 rounded-full bg-brand-200/18 blur-3xl" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.18),transparent_42%)]" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.06)_0%,rgba(255,255,255,0)_34%,rgba(17,12,14,0.18)_100%)]" />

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
