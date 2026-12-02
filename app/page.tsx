import Link from "next/link";
import { HybridHeader } from "@/components/HybridHeader";
import { HybridFooter } from "@/components/HybridFooter";
import { HeroBannerCarousel } from "@/components/HeroBannerCarousel";
import { HybridProductCard } from "@/components/HybridProductCard";
import {
  HYBRID_BANNERS,
  HYBRID_CATEGORIES,
  HYBRID_HOME_SECTIONS,
  getHybridProductsBySlugs,
} from "@/lib/hybrid-catalog";

export default function HomePage() {
  return (
    <div className="sl-root">
      <HybridHeader />

      <main className="sl-main">
        <HeroBannerCarousel banners={HYBRID_BANNERS} />

        {/* 8 Expanded Categories (4x2 Grid) */}
        <div className="sl-cat-grid">
          {HYBRID_CATEGORIES.map((cat) => (
            <Link key={cat.slug} href={`/c/${cat.slug}`} className="sl-cat-item">
              <div className="sl-cat-icon">
                <img src={cat.iconUrl} alt={cat.name} />
              </div>
              <span className="sl-cat-label">{cat.name}</span>
            </Link>
          ))}
        </div>

        {/* Curated Home Sections */}
        {HYBRID_HOME_SECTIONS.map((sec) => {
          const items = getHybridProductsBySlugs(sec.productSlugs);
          return (
            <section key={sec.title} className="sl-section">
              <div className="sl-section-head">
                <h2 className="sl-section-title">{sec.title}</h2>
                {sec.subtitle && <p className="sl-section-sub">{sec.subtitle}</p>}
              </div>
              <div>
                {items.map((prod) => (
                  <HybridProductCard key={`${sec.title}-${prod.slug}`} product={prod} />
                ))}
              </div>
            </section>
          );
        })}

        {/* Quick Sample Preview Strip */}
        <section className="sl-section" style={{ padding: "0 20px" }}>
          <div
            style={{
              borderRadius: 16,
              background: "#fff8dc",
              border: "1px solid #eee6c8",
              padding: "18px 16px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 800, color: "#8e6b00" }}>
              REPORT SAMPLE PREVIEW
            </div>
            <h3
              style={{
                margin: "6px 0 8px",
                fontSize: 17,
                fontFamily: "AliceDigitalLearning, Pretendard, sans-serif",
                color: "#24231f",
              }}
            >
              결제 전, 실제 완성 리포트 퀄리티를 확인해 보세요
            </h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
              <a
                href="/sample-life.html"
                style={{
                  padding: "7px 12px",
                  borderRadius: 999,
                  background: "#ffffff",
                  border: "1px solid #dfd1af",
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: "#30291f",
                  textDecoration: "none",
                }}
              >
                종합 인생 샘플
              </a>
              <a
                href="/sample-compatibility.html"
                style={{
                  padding: "7px 12px",
                  borderRadius: 999,
                  background: "#ffffff",
                  border: "1px solid #dfd1af",
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: "#30291f",
                  textDecoration: "none",
                }}
              >
                커플·부부 궁합 샘플
              </a>
              <a
                href="/sample-child.html"
                style={{
                  padding: "7px 12px",
                  borderRadius: 999,
                  background: "#ffffff",
                  border: "1px solid #dfd1af",
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: "#30291f",
                  textDecoration: "none",
                }}
              >
                자녀 사주 샘플
              </a>
              <a
                href="/sample-new-year.html"
                style={{
                  padding: "7px 12px",
                  borderRadius: 999,
                  background: "#ffffff",
                  border: "1px solid #dfd1af",
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: "#30291f",
                  textDecoration: "none",
                }}
              >
                2027 신년 샘플
              </a>
            </div>
          </div>
        </section>
      </main>

      <HybridFooter />

      <Link href="/mypage/reports" className="sl-float-btn">
        <span>📄</span>
        <span>내 리포트 보기</span>
      </Link>
    </div>
  );
}
