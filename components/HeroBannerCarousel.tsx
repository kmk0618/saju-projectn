"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { HybridBanner } from "@/lib/hybrid-catalog";

export function HeroBannerCarousel({ banners }: { banners: HybridBanner[] }) {
  const router = useRouter();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);

  const scrollToIndex = (idx: number) => {
    const el = trackRef.current;
    if (!el) return;
    const child = el.children[idx] as HTMLElement | undefined;
    if (!child) return;
    const targetLeft = child.offsetLeft - (el.clientWidth - child.clientWidth) / 2;
    el.scrollTo({ left: targetLeft, behavior: "smooth" });
    setActive(idx);
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setActive((prev) => {
        const next = (prev + 1) % banners.length;
        const el = trackRef.current;
        if (el) {
          const child = el.children[next] as HTMLElement | undefined;
          if (child) {
            const targetLeft = child.offsetLeft - (el.clientWidth - child.clientWidth) / 2;
            el.scrollTo({ left: targetLeft, behavior: "smooth" });
          }
        }
        return next;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [banners.length]);

  const handleScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let closest = 0;
    let minDiff = Infinity;
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i] as HTMLElement;
      const childCenter = child.offsetLeft + child.clientWidth / 2;
      const diff = Math.abs(childCenter - center);
      if (diff < minDiff) {
        minDiff = diff;
        closest = i;
      }
    }
    setActive(closest);
  };

  return (
    <div className="sl-carousel-wrap">
      <div
        ref={trackRef}
        className="sl-carousel-track"
        onScroll={handleScroll}
        role="region"
        aria-label="추천 사주 배너"
      >
        {banners.map((b, idx) => (
          <div
            key={b.id}
            className="sl-slide"
            onClick={() => router.push(b.linkUrl)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") router.push(b.linkUrl);
            }}
          >
            <img src={b.image} alt={b.title} loading={idx === 0 ? "eager" : "lazy"} />
            <div className="sl-slide-overlay">
              <span className="sl-slide-badge">{b.badge}</span>
              <div>
                <h2 className="sl-slide-title">{b.title}</h2>
                <p className="sl-slide-sub">{b.subtitle}</p>
                <div className="sl-slide-price">
                  {b.oldPriceText && <span className="sl-slide-old">{b.oldPriceText}</span>}
                  <span className="sl-slide-now">{b.priceText}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="sl-dots">
        {banners.map((b, idx) => (
          <button
            key={b.id}
            type="button"
            aria-label={`배너 ${idx + 1}로 이동`}
            className={`sl-dot ${idx === active ? "active" : ""}`}
            onClick={() => scrollToIndex(idx)}
          />
        ))}
      </div>
    </div>
  );
}
