import { Link } from 'react-router-dom'
import { ArrowRight, Mail, MapPin } from 'lucide-react'
import { FEATURED_BRANDS, SITE_BRAND, SITE_CATEGORIES } from './siteContent'
import BrandLogo from '../ui/BrandLogo'

const EXPLORE_LINKS = [
  { label: 'Beranda', href: '/' },
  { label: 'Katalog', href: '/katalog' },
  { label: 'Keranjang', href: '/keranjang' },
  { label: 'Checkout', href: '/checkout' },
  { label: 'Pesanan', href: '/pesanan' },
]

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-surface-200 bg-ink-900 text-white">
      <div className="mx-auto max-w-app px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr_0.8fr_0.9fr]">
          <div className="rounded-[2rem] border border-white/10 bg-white/5 p-6">
            <div className="mb-5 inline-flex rounded-[1.5rem] bg-white px-4 py-3 shadow-[0_18px_38px_rgba(0,0,0,0.12)]">
              <BrandLogo size="lg" className="h-16 sm:h-20" />
            </div>

            <p className="max-w-md text-sm leading-8 text-white/72">
              {SITE_BRAND.shortDescription} {SITE_BRAND.tagline} untuk tampilan beauty yang lebih terkurasi dan terasa rapi sejak awal.
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {['Original selection', 'Refined shades', 'Effortless checkout', 'Daily essentials'].map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-white/10 bg-white/10 px-3 py-2 text-xs font-semibold text-white/80"
                >
                  {item}
                </span>
              ))}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <InfoChip icon={<Mail size={14} />} label="glossybeauty@gmail.com" />
              <InfoChip icon={<MapPin size={15} />} label="Bekasi, Indonesia" />
            </div>
          </div>

          <FooterColumn title="Kategori">
            {SITE_CATEGORIES.map((item) => (
              <FooterLink key={item.id} to={item.href}>{item.label}</FooterLink>
            ))}
          </FooterColumn>

          <FooterColumn title="Brand Pilihan">
            {FEATURED_BRANDS.slice(0, 6).map((item) => (
              <FooterLink key={item.label} to={item.href}>{item.label}</FooterLink>
            ))}
          </FooterColumn>

          <FooterColumn title="Navigasi Belanja">
            {EXPLORE_LINKS.map((item) => (
              <FooterLink key={item.href} to={item.href}>{item.label}</FooterLink>
            ))}

            <Link
              to="/katalog"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-3 text-sm font-semibold text-white shadow-[0_14px_28px_rgba(180,84,108,0.2)] transition hover:bg-brand-600"
            >
              Lihat semua produk
              <ArrowRight size={16} />
            </Link>
          </FooterColumn>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-white/10 pt-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {['Transfer', 'Dana', 'GoPay', 'OVO', 'Virtual Account'].map((item) => (
              <span key={item} className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-white/72">
                {item}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-white/72">
            <span className="text-sm">Glossy Beauty: Unapologetic Beauty.❤️</span>
          </div>
        </div>

        <p className="mt-6 text-center text-xs leading-6 text-white/45">
          ©2026 {SITE_BRAND.fullName}. Curated beauty essentials for a more refined everyday routine.
        </p>
      </div>
    </footer>
  )
}

function FooterColumn({ title, children }) {
  return (
    <div>
      <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.3em] text-brand-200">
        {title}
      </p>
      <div className="space-y-3">{children}</div>
    </div>
  )
}

function FooterLink({ to, children }) {
  return (
    <Link
      to={to}
      className="block text-sm text-white/72 transition hover:text-white"
    >
      {children}
    </Link>
  )
}

function InfoChip({ icon, label }) {
  return (
    <div className="flex min-w-0 max-w-full items-center gap-2 rounded-full border border-white/10 bg-white/6 px-4 py-3 text-sm text-white/78">
      <span className="shrink-0 text-brand-200">
        {icon}
      </span>

      <span className="min-w-0 truncate whitespace-nowrap">
        {label}
      </span>
    </div>
  )
}
