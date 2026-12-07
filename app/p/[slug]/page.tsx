import { notFound } from "next/navigation";
import { HybridHeader } from "@/components/HybridHeader";
import { HybridFooter } from "@/components/HybridFooter";
import { PurchaseTickerBar } from "@/components/PurchaseTickerBar";
import { CheckoutFlowClient } from "@/components/CheckoutFlowClient";
import { HYBRID_PRODUCTS, getHybridProduct, type HybridProduct } from "@/lib/hybrid-catalog";
import { getReportCategoryConfig } from "@/lib/report-categories";
import type { ReportTocSummary } from "@/components/PaidPreviewTeaser";

/* 결제 직전 목차 요약 — 실제 리포트 아웃라인에서 서버에서만 뽑아 작은 요약만 내려보낸다 */
function buildToc(product: HybridProduct): ReportTocSummary | null {
  if (product.isFree || !product.backendSlug) return null;
  const cfg = getReportCategoryConfig(
    { slug: product.backendSlug },
    product.isAdult ? { report_theme: "adult-19" } : undefined
  );
  const map = new Map<number, ReportTocSummary["chapters"][number]>();
  for (const sec of cfg.outline) {
    const ch = map.get(sec.part_no) || { no: sec.part_no, title: sec.part_title, count: 0, sections: [] };
    ch.count += 1;
    if (ch.sections.length < 3) ch.sections.push(sec.section_title);
    map.set(sec.part_no, ch);
  }
  return {
    totalSections: cfg.outline.length,
    chapters: Array.from(map.values()).sort((a, b) => a.no - b.no),
  };
}

export function generateStaticParams() {
  return Object.keys(HYBRID_PRODUCTS).map((slug) => ({ slug }));
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = getHybridProduct(slug);
  if (!product) notFound();

  return (
    <div className="sl-root sl-dark">
      <HybridHeader />
      {!product.isFree && <PurchaseTickerBar title={product.title} />}

      <main className="sl-dark-shell">
        {/* Hero Visual */}
        <div className="sl-hero-banner-box">
          <img src={product.landingImages[0] || product.thumbnail} alt={product.title} />
        </div>

        {/* Product Intro & Highlights */}
        <div className="sl-prod-intro">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {product.isAdult && (
              <span
                style={{
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: "#dc2626",
                  color: "#ffffff",
                  fontSize: 11.5,
                  fontWeight: 800,
                }}
              >
                19+ 성인전용
              </span>
            )}
            <span
              style={{
                padding: "4px 10px",
                borderRadius: 999,
                background: product.isFree
                  ? "rgba(101, 240, 240, 0.16)"
                  : product.isAdult
                    ? "rgba(244, 63, 94, 0.22)"
                    : "#e8b914",
                color: product.isFree
                  ? "#65f0f0"
                  : product.isAdult
                    ? "#fda4af"
                    : "#171100",
                fontSize: 11.5,
                fontWeight: 800,
              }}
            >
              {product.isFree ? "무료 사주 체험" : `런칭특가 ${product.discountRate}% OFF`}
            </span>
            <span style={{ fontSize: 12, color: "#a1a1aa" }}>{product.reportPagesLabel}</span>
          </div>

          <h1
            style={{
              margin: "10px 0 8px",
              fontSize: 23,
              lineHeight: 1.32,
              fontFamily: "AliceDigitalLearning, Pretendard, sans-serif",
            }}
          >
            {product.title}
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: "#d4d4d8", lineHeight: 1.65 }}>
            {product.description}
          </p>

          {!product.isFree && (
            <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 14 }}>
              <span style={{ fontSize: 20, fontWeight: 700, color: "#65f0f0" }}>
                {product.discountRate}%
              </span>
              <span style={{ fontSize: 24, fontWeight: 800, color: "#ffffff" }}>
                {product.price.toLocaleString("ko-KR")}원
              </span>
              <span style={{ fontSize: 14, color: "#71717b", textDecoration: "line-through" }}>
                {product.originalPrice.toLocaleString("ko-KR")}원
              </span>
            </div>
          )}

          {/* Included Highlights */}
          <ul
            style={{
              listStyle: "none",
              padding: "14px 14px",
              margin: "16px 0 0",
              borderRadius: 12,
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.08)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
              fontSize: 13,
              color: "#e4e4e7",
            }}
          >
            {product.highlights.map((h) => (
              <li key={h} style={{ display: "flex", gap: 8, lineHeight: 1.5 }}>
                <span style={{ color: "#65f0f0", fontWeight: 800 }}>✓</span>
                <span>{h}</span>
              </li>
            ))}
          </ul>

          {product.sampleUrl && (
            <a href={product.sampleUrl} className="sl-sample-chip">
              <span>📄</span>
              <span>실제 리포트 블러 샘플 미리보기 →</span>
            </a>
          )}
        </div>

        {/* Interactive Saju Form + Instant Manse + Real PortOne V1 Checkout */}
        <CheckoutFlowClient product={product} toc={buildToc(product)} />
      </main>

      <HybridFooter />
    </div>
  );
}
