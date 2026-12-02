import Link from "next/link";
import type { HybridProduct } from "@/lib/hybrid-catalog";

export function HybridProductCard({ product }: { product: HybridProduct }) {
  return (
    <Link href={`/p/${product.slug}`} className="sl-card">
      <div className="sl-card-row">
        <div className="sl-thumb">
          <img src={product.thumbnail} alt={product.title} loading="lazy" />
          {product.isAdult ? (
            <span className="sl-thumb-badge sl-thumb-badge-adult">19+ 성인</span>
          ) : (
            product.isCore && <span className="sl-thumb-badge">PDF 리포트</span>
          )}
        </div>
        <div className="sl-card-body">
          <h3 className="sl-card-title">{product.title}</h3>

          {product.rating !== null ? (
            <div className="sl-card-meta">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#fac600" stroke="#fac600" strokeWidth="2">
                <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
              </svg>
              <span>{product.rating.toFixed(1)}</span>
              <span>·</span>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {product.tagline}
              </span>
            </div>
          ) : (
            <p className="sl-card-tagline">{product.tagline}</p>
          )}

          {product.isFree ? (
            <div className="sl-card-price">
              <span className="sl-free-tag">무료</span>
            </div>
          ) : (
            <div className="sl-card-price">
              {product.discountRate && <span className="sl-disc">{product.discountRate}%</span>}
              <span className="sl-price-now">{product.price.toLocaleString("ko-KR")}원</span>
              {product.originalPrice > product.price && (
                <span className="sl-price-old">
                  {product.originalPrice.toLocaleString("ko-KR")}원
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
