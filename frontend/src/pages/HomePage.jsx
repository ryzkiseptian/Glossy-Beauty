import { useState, useEffect, useRef } from "react";

// ─── Mock Data ────────────────────────────────────────────────────────────────
const banners = [
  {
    id: 1,
    title: "Beauty Sale",
    subtitle: "Up to 70% OFF",
    cta: "Shop Now",
    bg: "linear-gradient(135deg, #fce4ec 0%, #f8bbd0 40%, #f48fb1 100%)",
    accent: "#e91e63",
    img: "https://placehold.co/320x180/f8bbd0/e91e63?text=Beauty+Sale",
  },
  {
    id: 2,
    title: "New Arrivals",
    subtitle: "Fresh Looks for You",
    cta: "Explore",
    bg: "linear-gradient(135deg, #fce4ec 0%, #ffe0b2 40%, #ffcc80 100%)",
    accent: "#ff6f00",
    img: "https://placehold.co/320x180/ffe0b2/ff6f00?text=New+Arrivals",
  },
  {
    id: 3,
    title: "Skincare Week",
    subtitle: "Glow Up Season",
    cta: "Discover",
    bg: "linear-gradient(135deg, #f3e5f5 0%, #e1bee7 40%, #ce93d8 100%)",
    accent: "#8e24aa",
    img: "https://placehold.co/320x180/e1bee7/8e24aa?text=Skincare+Week",
  },
];

const categories = [
  { id: 1, name: "Makeup",    icon: "💄", color: "#fce4ec" },
  { id: 2, name: "Skincare",  icon: "✨", color: "#e8f5e9" },
  { id: 3, name: "Fragrance", icon: "🌸", color: "#e3f2fd" },
  { id: 4, name: "Body Care", icon: "🧴", color: "#fff8e1" },
  { id: 5, name: "Hair Care", icon: "💫", color: "#f3e5f5" },
];

const brands = ["Maybelline", "Wardah", "Emina", "MS Glow", "Hanasui", "Pixy", "Purbasari", "L'Oreal"];

const flashSaleProducts = [
  {
    id: 1, name: "Lux Matte Lipstick",
    price: 129000, originalPrice: 334000, discount: 50,
    rating: 4.8, reviews: 1200, badge: "Best",
    img: "https://placehold.co/160x160/fce4ec/e91e63?text=Lipstick",
  },
  {
    id: 2, name: "Hydrating Facial Mist",
    price: 61000, originalPrice: 169000, discount: 40,
    rating: 4.5, reviews: 890, badge: "Hot",
    img: "https://placehold.co/160x160/e3f2fd/1565c0?text=Mist",
  },
  {
    id: 3, name: "Velvet Glow Serum",
    price: 165000, originalPrice: 334000, discount: 35,
    rating: 4.9, reviews: 2100, badge: "New",
    img: "https://placehold.co/160x160/f3e5f5/6a1b9a?text=Serum",
  },
  {
    id: 4, name: "Rose Blush Palette",
    price: 89000, originalPrice: 220000, discount: 45,
    rating: 4.6, reviews: 670, badge: "",
    img: "https://placehold.co/160x160/fce4ec/ad1457?text=Blush",
  },
];

const featuredProducts = [
  {
    id: 5, name: "Lux Matte Lipstick",
    price: 129000, originalPrice: 334000, discount: 26, secondDiscount: 70,
    rating: 4.8, reviews: 1200, badge: "", category: "Makeup",
    img: "https://placehold.co/200x200/fce4ec/e91e63?text=Lipstick",
  },
  {
    id: 6, name: "Velvet Glow Serum",
    price: 165000, originalPrice: 334000, discount: 25, secondDiscount: 69,
    rating: 4.9, reviews: 2100, badge: "", category: "Skincare",
    img: "https://placehold.co/200x200/f3e5f5/6a1b9a?text=Serum",
  },
  {
    id: 7, name: "Glow Primer",
    price: 75000, originalPrice: 180000, discount: 30, secondDiscount: 58,
    rating: 4.7, reviews: 540, badge: "New", category: "Makeup",
    img: "https://placehold.co/200x200/fff8e1/e65100?text=Primer",
  },
  {
    id: 8, name: "Hydra Toner",
    price: 95000, originalPrice: 210000, discount: 28, secondDiscount: 55,
    rating: 4.5, reviews: 820, badge: "Hot", category: "Skincare",
    img: "https://placehold.co/200x200/e8f5e9/2e7d32?text=Toner",
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (n) => "Rp " + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

const Stars = ({ rating }) => {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  return (
    <span style={{ color: "#f59e0b", fontSize: 11, letterSpacing: 1 }}>
      {"★".repeat(full)}
      {half ? "½" : ""}
      {"☆".repeat(5 - full - (half ? 1 : 0))}
    </span>
  );
};

// ─── Flash Sale Timer ─────────────────────────────────────────────────────────
function FlashTimer({ endMs }) {
  const [left, setLeft] = useState(endMs);
  useEffect(() => {
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  const h = String(Math.floor(left / 3600000)).padStart(2, "0");
  const m = String(Math.floor((left % 3600000) / 60000)).padStart(2, "0");
  const s = String(Math.floor((left % 60000) / 1000)).padStart(2, "0");
  return (
    <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
      {[h, m, s].map((v, i) => (
        <span key={i} style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <span style={{
            background: "#e91e63", color: "#fff", borderRadius: 6,
            padding: "2px 7px", fontFamily: "'Courier New', monospace",
            fontWeight: 700, fontSize: 13, minWidth: 28, textAlign: "center",
          }}>
            {v}
          </span>
          {i < 2 && <span style={{ color: "#e91e63", fontWeight: 700, fontSize: 14 }}>:</span>}
        </span>
      ))}
    </div>
  );
}

// ─── Product Card ─────────────────────────────────────────────────────────────
function ProductCard({ p, size = "normal" }) {
  const [wish, setWish] = useState(false);
  const isSmall = size === "small";
  return (
    <div
      style={{
        background: "#fff", borderRadius: 14, overflow: "hidden",
        boxShadow: "0 2px 12px rgba(233,30,99,0.07)",
        position: "relative", transition: "transform 0.2s, box-shadow 0.2s",
        cursor: "pointer",
        flex: isSmall ? "0 0 155px" : "1 1 0",
        minWidth: isSmall ? 155 : 0,
      }}
      onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.boxShadow = "0 8px 24px rgba(233,30,99,0.15)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "0 2px 12px rgba(233,30,99,0.07)"; }}
    >
      <div style={{ position: "absolute", top: 8, left: 8, zIndex: 2, display: "flex", flexDirection: "column", gap: 4 }}>
        {p.secondDiscount && (
          <span style={{ background: "#e91e63", color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 5, padding: "2px 6px" }}>
            {p.secondDiscount}%
          </span>
        )}
        <span style={{ background: "#ff6b35", color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 5, padding: "2px 6px" }}>
          {p.discount}%
        </span>
      </div>

      {p.badge && (
        <div style={{ position: "absolute", top: 8, right: 36, zIndex: 2 }}>
          <span style={{
            background: p.badge === "New" ? "#4caf50" : p.badge === "Hot" ? "#ff5722" : "#ff9800",
            color: "#fff", fontSize: 9, fontWeight: 700, borderRadius: 4, padding: "2px 5px",
          }}>
            {p.badge}
          </span>
        </div>
      )}

      <button
        onClick={(e) => { e.stopPropagation(); setWish((w) => !w); }}
        style={{
          position: "absolute", top: 8, right: 8, zIndex: 2,
          background: wish ? "#fce4ec" : "rgba(255,255,255,0.9)",
          border: "none", borderRadius: "50%", width: 26, height: 26,
          cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 13, color: wish ? "#e91e63" : "#ccc",
          boxShadow: "0 1px 4px rgba(0,0,0,0.1)",
        }}
      >
        {wish ? "♥" : "♡"}
      </button>

      <img src={p.img} alt={p.name} style={{ width: "100%", height: isSmall ? 130 : 150, objectFit: "cover", display: "block" }} />

      <div style={{ padding: "10px 10px 12px" }}>
        <p style={{ fontSize: 12, fontWeight: 600, color: "#333", margin: "0 0 4px", lineHeight: 1.3 }}>{p.name}</p>
        <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 5 }}>
          <Stars rating={p.rating} />
          <span style={{ fontSize: 10, color: "#999" }}>({p.reviews?.toLocaleString()})</span>
        </div>
        <div style={{ marginBottom: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#e91e63" }}>{fmt(p.price)}</span>
          <span style={{ fontSize: 10, color: "#bbb", textDecoration: "line-through", marginLeft: 5 }}>
            {fmt(p.originalPrice)}
          </span>
        </div>
        <button
          style={{
            width: "100%", padding: "6px 0",
            background: "linear-gradient(90deg, #e91e63, #f06292)",
            color: "#fff", border: "none", borderRadius: 8,
            fontSize: 11, fontWeight: 700, cursor: "pointer", transition: "opacity 0.2s",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.85")}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
        >
          Add to Cart
        </button>
      </div>
    </div>
  );
}

// ─── Banner Carousel ──────────────────────────────────────────────────────────
function BannerCarousel() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setActive((a) => (a + 1) % banners.length), 4000);
    return () => clearInterval(t);
  }, []);
  const b = banners[active];
  return (
    <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", marginBottom: 20 }}>
      <div style={{
        background: b.bg, padding: "28px 24px", minHeight: 160,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        transition: "background 0.5s",
      }}>
        <div>
          <div style={{
            fontSize: 11, fontWeight: 600, color: b.accent,
            background: "rgba(255,255,255,0.6)", borderRadius: 20,
            padding: "3px 10px", display: "inline-block", marginBottom: 8,
          }}>
            ✦ Limited Offer
          </div>
          <h2 style={{ fontSize: 28, fontWeight: 900, color: b.accent, margin: "0 0 4px", fontFamily: "'Georgia', serif", lineHeight: 1.1 }}>
            {b.title}
          </h2>
          <p style={{ fontSize: 15, color: "#555", margin: "0 0 16px" }}>{b.subtitle}</p>
          <button style={{
            background: b.accent, color: "#fff", border: "none",
            borderRadius: 24, padding: "9px 22px", fontSize: 13,
            fontWeight: 700, cursor: "pointer",
            boxShadow: `0 4px 14px ${b.accent}55`,
          }}>
            {b.cta} →
          </button>
        </div>
        <img src={b.img} alt={b.title} style={{ width: 140, borderRadius: 12, boxShadow: "0 8px 24px rgba(0,0,0,0.12)" }} />
      </div>
      <div style={{ position: "absolute", bottom: 10, left: "50%", transform: "translateX(-50%)", display: "flex", gap: 6 }}>
        {banners.map((_, i) => (
          <button key={i} onClick={() => setActive(i)} style={{
            width: i === active ? 20 : 6, height: 6, borderRadius: 3,
            background: i === active ? "#e91e63" : "rgba(255,255,255,0.6)",
            border: "none", cursor: "pointer", transition: "width 0.3s", padding: 0,
          }} />
        ))}
      </div>
    </div>
  );
}

// ─── Main HomePage ────────────────────────────────────────────────────────────
export default function HomePage() {
  const flashScrollRef = useRef(null);

  const scrollFlash = (dir) => {
    if (flashScrollRef.current) {
      flashScrollRef.current.scrollBy({ left: dir * 170, behavior: "smooth" });
    }
  };

  return (
    <div style={{ background: "#fff9fb", minHeight: "100vh", fontFamily: "'Nunito', 'Segoe UI', sans-serif" }}>
      <main style={{ maxWidth: 1100, margin: "0 auto", padding: "20px 20px 40px" }}>

        {/* Banner Carousel */}
        <BannerCarousel />

        {/* Category Pills */}
        <section style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 4 }}>
            {categories.map((c) => (
              <button key={c.id} style={{
                flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center",
                gap: 6, padding: "12px 18px", background: c.color,
                border: "1.5px solid transparent", borderRadius: 14, cursor: "pointer",
                transition: "border-color 0.2s, transform 0.2s", minWidth: 80,
              }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#e91e63"; e.currentTarget.style.transform = "translateY(-2px)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "transparent"; e.currentTarget.style.transform = "translateY(0)"; }}
              >
                <span style={{ fontSize: 24 }}>{c.icon}</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#444" }}>{c.name}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Flash Sale Section */}
        <section style={{
          background: "linear-gradient(135deg, #fff0f5, #fce4ec)",
          borderRadius: 18, padding: "18px 20px", marginBottom: 28,
          border: "1px solid #f8bbd0",
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 18 }}>⚡</span>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 900, color: "#e91e63" }}>Flash Sale</h2>
              </div>
              <FlashTimer endMs={8 * 3600000 + 15 * 60000 + 24000} />
            </div>
            <button style={{
              background: "none", border: "1.5px solid #e91e63",
              color: "#e91e63", borderRadius: 20, padding: "5px 14px",
              fontSize: 12, fontWeight: 700, cursor: "pointer",
            }}>
              See All →
            </button>
          </div>

          <div style={{ position: "relative" }}>
            <button onClick={() => scrollFlash(-1)} style={{
              position: "absolute", left: -14, top: "50%", transform: "translateY(-50%)",
              zIndex: 2, background: "#fff", border: "1px solid #fce4ec",
              borderRadius: "50%", width: 28, height: 28, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)", fontSize: 12,
            }}>◀</button>

            <div ref={flashScrollRef} style={{ display: "flex", gap: 12, overflowX: "auto", scrollbarWidth: "none" }}>
              {flashSaleProducts.map((p) => (
                <ProductCard key={p.id} p={p} size="small" />
              ))}
            </div>

            <button onClick={() => scrollFlash(1)} style={{
              position: "absolute", right: -14, top: "50%", transform: "translateY(-50%)",
              zIndex: 2, background: "#fff", border: "1px solid #fce4ec",
              borderRadius: "50%", width: 28, height: 28, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)", fontSize: 12,
            }}>▶</button>
          </div>
        </section>

        {/* Brands */}
        <section style={{ marginBottom: 28 }}>
          <h2 style={{ fontSize: 15, fontWeight: 800, color: "#333", margin: "0 0 12px" }}>✦ Top Brands</h2>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
            {brands.map((b) => (
              <button key={b} style={{
                flexShrink: 0, padding: "7px 16px",
                background: "#fff", border: "1.5px solid #fce4ec",
                borderRadius: 20, fontSize: 12, fontWeight: 600, color: "#666",
                cursor: "pointer", transition: "all 0.2s",
              }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "#fce4ec"; e.currentTarget.style.color = "#e91e63"; e.currentTarget.style.borderColor = "#e91e63"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "#fff"; e.currentTarget.style.color = "#666"; e.currentTarget.style.borderColor = "#fce4ec"; }}
              >
                {b}
              </button>
            ))}
          </div>
        </section>

        {/* Featured Products */}
        <section>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <h2 style={{ fontSize: 17, fontWeight: 900, color: "#333", margin: 0 }}>💎 Featured Products</h2>
            <button style={{
              background: "none", border: "1.5px solid #e91e63",
              color: "#e91e63", borderRadius: 20, padding: "5px 14px",
              fontSize: 12, fontWeight: 700, cursor: "pointer",
            }}>
              View All →
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 14 }}>
            {featuredProducts.map((p) => (
              <ProductCard key={p.id} p={p} />
            ))}
          </div>
        </section>

        {/* Promo Banner Bottom */}
        <section style={{
          marginTop: 28,
          background: "linear-gradient(135deg, #e91e63, #f48fb1)",
          borderRadius: 18, padding: "24px 28px",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          color: "#fff",
        }}>
          <div>
            <p style={{ margin: "0 0 4px", fontSize: 12, opacity: 0.8 }}>Special for new members</p>
            <h3 style={{ margin: "0 0 8px", fontSize: 22, fontWeight: 900, fontFamily: "'Georgia', serif" }}>
              Get Extra 20% Off
            </h3>
            <p style={{ margin: "0 0 14px", fontSize: 13, opacity: 0.9 }}>Use code: <strong>GLAMORA20</strong></p>
            <button style={{
              background: "#fff", color: "#e91e63",
              border: "none", borderRadius: 24, padding: "9px 22px",
              fontSize: 13, fontWeight: 700, cursor: "pointer",
            }}>
              Claim Now →
            </button>
          </div>
          <div style={{ fontSize: 64, opacity: 0.3 }}>🎁</div>
        </section>

      </main>
    </div>
  );
}