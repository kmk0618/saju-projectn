"use client";

import type { HybridProduct } from "@/lib/hybrid-catalog";
import type { SajuCalcPayload } from "./MansePreviewCard";
import {
  GAN_NATURE,
  SAMPLE_DIR,
  buildCopy,
  focusOf,
  ganIconPath,
  jiIconPath,
  nicknameOf,
  ohaengBars,
  pctText,
  usefulOf,
  type ReportTocSummary,
} from "@/lib/saju-preview-copy";

export type { ReportTocSummary };


/* 결제 전 무료 미리보기 공통 컴포넌트
 * - 고객 본인 만세력 값(일주·오행·강약·대운)만으로 템플릿 문장을 만든다 (LLM 호출 없음)
 * - 앞 3~4줄은 또렷하게, 이어지는 본문·목차는 흐림 + 자물쇠 배지로 가린다
 */

function GanJiIcon({ gan, ji }: { gan: string; ji: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, flexShrink: 0 }}>
      <img
        src={ganIconPath(gan)}
        alt={gan}
        style={{ width: 52, height: 52, display: "block" }}
      />
      <img
        src={jiIconPath(ji)}
        alt={ji}
        style={{ width: 52, height: 52, display: "block" }}
      />
    </div>
  );
}

export function PaidPreviewTeaser({
  product,
  calc,
  partnerCalc,
  keywords,
  toc,
}: {
  product: HybridProduct;
  calc: SajuCalcPayload;
  partnerCalc: SajuCalcPayload | null;
  keywords: string[];
  toc?: ReportTocSummary | null;
}) {
  const focus = focusOf(product);
  const adult = focus === "adult";
  const accent = adult ? "#fda4af" : "#f6d45f";
  const cardBg = adult
    ? "linear-gradient(160deg, #2b0f1b 0%, #190d14 70%, #141118 100%)"
    : "linear-gradient(160deg, #1d1a12 0%, #141417 65%, #111114 100%)";
  const border = adult ? "1px solid rgba(244, 63, 94, 0.4)" : "1px solid rgba(232, 185, 20, 0.32)";

  const gan = calc.saju.day.gan;
  const ji = calc.saju.day.ji;
  const bGan = partnerCalc?.saju.day.gan || "";
  const bJi = partnerCalc?.saju.day.ji || "";
  const { clear, locked } = buildCopy(focus, calc, partnerCalc);

  const lockedToc = (toc?.chapters || []).flatMap((c) => c.sections.slice(0, 3).map((t) => `${c.no}장 · ${t}`)).slice(0, 4);
  const subjectLabel = focus === "child" ? "우리 아이" : partnerCalc ? "두 사람" : "나의";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* 1) 큰 비주얼 + 한눈에 보는 결과 카드 */}
      <div style={{ borderRadius: 20, overflow: "hidden", background: cardBg, border }}>
        <div style={{ position: "relative", width: "100%", aspectRatio: "4 / 3", background: "#111" }}>
          <img
            src={product.thumbnail}
            alt={product.title}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center 25%",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: adult
                ? "linear-gradient(180deg, rgba(25,13,20,0.05) 25%, rgba(25,13,20,0.75) 68%, #1d0e16 100%)"
                : "linear-gradient(180deg, rgba(17,17,20,0.05) 25%, rgba(17,17,20,0.75) 68%, #17150f 100%)",
            }}
          />
          <span
            style={{
              position: "absolute",
              top: 12,
              left: 12,
              padding: "5px 11px",
              borderRadius: 999,
              background: adult ? "#dc2626" : "#e8b914",
              color: adult ? "#fff" : "#171100",
              fontSize: 11.5,
              fontWeight: 800,
            }}
          >
            {adult ? "19+ " : ""}
            {subjectLabel} 결과 무료 미리보기
          </span>
          <div style={{ position: "absolute", left: 16, right: 16, bottom: 14 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: accent }}>
              {product.shortTitle} · 정밀 만세력 분석 완료
            </div>
            <div
              style={{
                marginTop: 4,
                fontSize: 27,
                lineHeight: 1.2,
                fontWeight: 900,
                color: "#ffffff",
                fontFamily: "AliceDigitalLearning, Pretendard, sans-serif",
                textShadow: "0 2px 12px rgba(0,0,0,0.6)",
                wordBreak: "keep-all",
              }}
            >
              {gan}
              {ji}일주 · {nicknameOf(gan, ji)}
              {bGan && (
                <span style={{ display: "block", fontSize: 19, marginTop: 2, color: accent }}>
                  × {bGan}
                  {bJi}일주 · {nicknameOf(bGan, bJi)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div style={{ padding: "14px 16px 18px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <GanJiIcon gan={gan} ji={ji} />
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#fafafa", lineHeight: 1.45, wordBreak: "keep-all" }}>
                &lsquo;{GAN_NATURE[gan]}&rsquo;의 기운
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {keywords.slice(0, 4).map((k) => (
                  <span
                    key={k}
                    style={{
                      padding: "4px 9px",
                      borderRadius: 999,
                      background: adult ? "rgba(244,63,94,0.16)" : "rgba(232,185,20,0.14)",
                      border: adult ? "1px solid rgba(253,164,175,0.3)" : "1px solid rgba(246,212,95,0.3)",
                      color: adult ? "#fecdd3" : "#fde68a",
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    #{k}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 오행 막대 + 강약/보완 */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6 }}>
            {ohaengBars(calc).map((b) => {
              return (
                <div key={b.key} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                  <div
                    style={{
                      width: "100%",
                      height: 46,
                      borderRadius: 8,
                      background: "rgba(255,255,255,0.06)",
                      display: "flex",
                      alignItems: "flex-end",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        height: `${Math.max(6, b.pct)}%`,
                        background: b.color,
                        opacity: b.strongest ? 1 : 0.6,
                      }}
                    />
                  </div>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: "#e4e4e7" }}>
                    {b.key}
                    {b.han} {b.cnt}
                  </span>
                </div>
              );
            })}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div style={{ padding: "9px 11px", borderRadius: 10, background: "rgba(255,255,255,0.05)" }}>
              <div style={{ fontSize: 11, color: "#a1a1aa" }}>일간의 힘</div>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#fafafa", marginTop: 2 }}>{pctText(calc)}</div>
            </div>
            <div style={{ padding: "9px 11px", borderRadius: 10, background: "rgba(255,255,255,0.05)" }}>
              <div style={{ fontSize: 11, color: "#a1a1aa" }}>채우면 풀리는 기운</div>
              <div style={{ fontSize: 14, fontWeight: 800, color: accent, marginTop: 2 }}>{usefulOf(calc)} 기운</div>
            </div>
          </div>
        </div>
      </div>

      {/* 2) 리포트 본문 맛보기 + 흐림 */}
      <div
        style={{
          borderRadius: 18,
          background: "#f7f3ea",
          color: "#1f2937",
          padding: "18px 16px 0",
          border: adult ? "2px solid rgba(244,63,94,0.55)" : "2px solid rgba(232,185,20,0.55)",
          overflow: "hidden",
        }}
      >
        <div style={{ fontSize: 11, fontWeight: 800, color: adult ? "#be123c" : "#92400e", letterSpacing: "0.04em" }}>
          리포트 본문 미리보기 · SECTION 01
        </div>
        <h3
          style={{
            margin: "6px 0 10px",
            fontSize: 18,
            lineHeight: 1.4,
            fontFamily: "AliceDigitalLearning, Pretendard, sans-serif",
            color: "#111827",
            wordBreak: "keep-all",
          }}
        >
          {partnerCalc
            ? `${gan}${ji} × ${bGan}${bJi}, 두 사람의 원국이 만나는 방식`
            : `${gan}${ji}일주, ${focus === "child" ? "아이" : "나"}라는 그릇의 모양`}
        </h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {clear.map((t) => (
            <p key={t} style={{ margin: 0, fontSize: 14.5, lineHeight: 1.75, wordBreak: "keep-all" }}>
              {t}
            </p>
          ))}
        </div>

        <div style={{ position: "relative", marginTop: 8 }}>
          <div
            aria-hidden="true"
            style={{
              filter: "blur(5px)",
              userSelect: "none",
              pointerEvents: "none",
              display: "flex",
              flexDirection: "column",
              gap: 8,
              paddingBottom: 18,
            }}
          >
            {locked.map((t) => (
              <p key={t} style={{ margin: 0, fontSize: 14.5, lineHeight: 1.75 }}>
                {t}
              </p>
            ))}
            {lockedToc.map((t) => (
              <div
                key={t}
                style={{
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: "rgba(0,0,0,0.06)",
                  fontSize: 13.5,
                  fontWeight: 700,
                }}
              >
                {t}
              </div>
            ))}
          </div>
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "linear-gradient(180deg, rgba(247,243,234,0) 0%, rgba(247,243,234,0.85) 45%, #f7f3ea 80%)",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              paddingBottom: 18,
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 4,
                padding: "12px 16px",
                borderRadius: 14,
                background: adult ? "#3b0d1c" : "#1c1917",
                color: "#fff",
                boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
                textAlign: "center",
                maxWidth: "92%",
              }}
            >
              <span style={{ fontSize: 14.5, fontWeight: 800 }}>🔒 결제하면 전체 열람</span>
              <span style={{ fontSize: 12, color: accent, fontWeight: 700, wordBreak: "keep-all" }}>
                {toc ? `총 ${toc.totalSections}개 섹션 · ` : ""}
                {product.reportPagesLabel}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* 결제 직전: PDF 실물 페이지 3장(가로 스와이프, 3번째 흐림) + 목차 요약 */
export function ReportPagesPeek({
  product,
  toc,
}: {
  product: HybridProduct;
  toc?: ReportTocSummary | null;
}) {
  const dir = SAMPLE_DIR[product.backendSlug || ""] || "life";
  const pages = [1, 2, 3].map((n) => `/samples/${dir}/page-0${n}.jpg`);
  const adult = Boolean(product.isAdult);
  const accent = adult ? "#fda4af" : "#f6d45f";

  return (
    <div
      style={{
        borderRadius: 18,
        background: "#18181b",
        border: "1px solid rgba(255,255,255,0.1)",
        padding: "16px 0 16px",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div style={{ padding: "0 16px" }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: accent }}>실제로 받게 될 PDF 미리보기</div>
        <div style={{ fontSize: 17, fontWeight: 800, color: "#fafafa", marginTop: 4, wordBreak: "keep-all" }}>
          {product.reportPagesLabel}
          {toc ? ` · 총 ${toc.totalSections}개 섹션` : ""}
        </div>
        <div style={{ fontSize: 12, color: "#a1a1aa", marginTop: 2 }}>옆으로 넘겨 보세요 →</div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 10,
          overflowX: "auto",
          scrollSnapType: "x mandatory",
          padding: "0 16px 4px",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {pages.map((src, idx) => {
          const locked = idx === 2;
          return (
            <div
              key={src}
              style={{
                position: "relative",
                flex: "0 0 62%",
                maxWidth: 240,
                aspectRatio: "952 / 1408",
                borderRadius: 10,
                overflow: "hidden",
                scrollSnapAlign: "start",
                background: "#fff",
                boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
              }}
            >
              <img
                src={src}
                alt={`리포트 샘플 ${idx + 1}쪽`}
                loading="lazy"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                  filter: locked ? "blur(4px)" : undefined,
                  transform: locked ? "scale(1.06)" : undefined,
                }}
              />
              {locked && (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "rgba(0,0,0,0.35)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <span
                    style={{
                      padding: "8px 12px",
                      borderRadius: 999,
                      background: "rgba(17,17,20,0.88)",
                      color: "#fff",
                      fontSize: 12.5,
                      fontWeight: 800,
                    }}
                  >
                    🔒 결제 후 전체 열람
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {toc && toc.chapters.length > 0 && (
        <div style={{ padding: "0 16px", display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 12.5, fontWeight: 800, color: "#e4e4e7" }}>목차 요약</div>
          {toc.chapters.map((c) => (
            <div
              key={c.no}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 10,
                padding: "9px 11px",
                borderRadius: 10,
                background: "rgba(255,255,255,0.05)",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 11, color: accent, fontWeight: 800 }}>CHAPTER {c.no}</div>
                <div style={{ fontSize: 13.5, color: "#fafafa", fontWeight: 700, lineHeight: 1.45, wordBreak: "keep-all" }}>
                  {c.title}
                </div>
              </div>
              <span style={{ fontSize: 12, color: "#a1a1aa", flexShrink: 0, marginTop: 2 }}>{c.count}섹션</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
