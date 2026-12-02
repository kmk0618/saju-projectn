import Link from "next/link";
import { notFound } from "next/navigation";
import { HybridHeader } from "@/components/HybridHeader";
import { HybridFooter } from "@/components/HybridFooter";
import { HybridProductCard } from "@/components/HybridProductCard";
import {
  HYBRID_CATEGORIES,
  getHybridCategory,
  getHybridProductsBySlugs,
} from "@/lib/hybrid-catalog";

export function generateStaticParams() {
  return HYBRID_CATEGORIES.map((c) => ({ slug: c.slug }));
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cat = getHybridCategory(slug);
  if (!cat) notFound();

  const items = getHybridProductsBySlugs(cat.productSlugs);

  return (
    <div className="sl-root">
      <HybridHeader />

      <main className="sl-main">
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "18px 20px",
          }}
        >
          <Link
            href="/"
            aria-label="뒤로 가기"
            style={{
              position: "absolute",
              left: 16,
              width: 36,
              height: 36,
              borderRadius: "50%",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#111827",
              textDecoration: "none",
            }}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m12 19-7-7 7-7" />
              <path d="M19 12H5" />
            </svg>
          </Link>
          <h1
            style={{
              margin: 0,
              fontSize: 20,
              fontFamily: "AliceDigitalLearning, Pretendard, sans-serif",
              color: "#111111",
            }}
          >
            {cat.name}
          </h1>
        </div>

        {/* Category Pills Quick Switcher */}
        <div
          style={{
            display: "flex",
            gap: 8,
            overflowX: "auto",
            padding: "0 18px 12px",
            scrollbarWidth: "none",
          }}
        >
          {HYBRID_CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              href={`/c/${c.slug}`}
              style={{
                flexShrink: 0,
                padding: "7px 13px",
                borderRadius: 999,
                fontSize: 13,
                fontWeight: 700,
                textDecoration: "none",
                background: c.slug === cat.slug ? "#111827" : "#f4f4f5",
                color: c.slug === cat.slug ? "#ffffff" : "#52525b",
              }}
            >
              {c.name}
            </Link>
          ))}
        </div>

        <div>
          {items.map((product) => (
            <HybridProductCard key={product.slug} product={product} />
          ))}
        </div>
      </main>

      <HybridFooter />
    </div>
  );
}
