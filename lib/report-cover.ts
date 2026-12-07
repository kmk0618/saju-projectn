/* PDF 1쪽 표지 — 결제 전 미리보기 상단 카드와 같은 디자인.
 * 상품 이미지(public/ui/custom) 위에 주문자 정보(상품명·일주·별칭·천간/지지 아이콘·오행 막대·생성일)만 얹는다.
 * 이미지는 PDF 렌더(setContent, about:blank)에서도 박히도록 data URI 로 넣고, 파일을 못 읽으면 절대 URL 로 대신한다. */
import fs from "node:fs";
import path from "node:path";
import type { SajuCalcPayload } from "@/components/MansePreviewCard";
import { getHybridProduct, type HybridProduct } from "@/lib/hybrid-catalog";
import { validateBirthInput } from "@/lib/birth-input";
import { GAN_NATURE, ganIconPath, jiIconPath, nicknameOf, ohaengBars } from "@/lib/saju-preview-copy";

const CATEGORY_PRODUCT: Record<string, string> = {
  life: "life-report",
  couple: "couple-compatibility",
  child: "child-report",
  new_year: "new-year",
};

const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png" };
const assetCache = new Map<string, string>();

function esc(s: unknown) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function assetSrc(publicPath: string, origin?: string): string {
  const hit = assetCache.get(publicPath);
  if (hit) return hit;
  try {
    const file = path.join(process.cwd(), "public", publicPath.replace(/^\/+/, ""));
    const buf = fs.readFileSync(file);
    const uri = `data:${MIME[path.extname(file).toLowerCase()] || "application/octet-stream"};base64,${buf.toString("base64")}`;
    assetCache.set(publicPath, uri);
    return uri;
  } catch {
    const base = (origin || process.env.NEXT_PUBLIC_SITE_URL || "https://saju.projectn.xyz").replace(/\/+$/, "");
    return `${base}${publicPath}`;
  }
}

export function resolveCoverProduct(storefrontSlug: string | null | undefined, reportCategory: string, isAdult19: boolean) {
  if (isAdult19) return getHybridProduct("adult-19-saju") || null;
  const sf = storefrontSlug ? getHybridProduct(storefrontSlug) : undefined;
  if (sf && !sf.isFree && !sf.isAdult) return sf;
  return getHybridProduct(CATEGORY_PRODUCT[reportCategory] || "life-report") || null;
}

function calcOf(raw: any): SajuCalcPayload | null {
  if (!raw || typeof raw !== "object") return null;
  try {
    return validateBirthInput(raw).calculation as SajuCalcPayload;
  } catch {
    return null;
  }
}

function iconPair(calc: SajuCalcPayload, origin?: string) {
  const { gan, ji } = calc.saju.day;
  return `<div class="cv-icons"><img src="${assetSrc(ganIconPath(gan), origin)}" alt="${esc(gan)}"/><img src="${assetSrc(jiIconPath(ji), origin)}" alt="${esc(ji)}"/></div>`;
}

function barsHtml(calc: SajuCalcPayload, label: string) {
  const bars = ohaengBars(calc)
    .map(
      (b) =>
        `<div class="cv-bar"><div class="cv-track"><div class="cv-fill" style="height:${Math.max(6, b.pct)}%;background:${b.color};opacity:${b.strongest ? 1 : 0.6}"></div></div><span>${esc(b.key)}${esc(b.han)} ${b.cnt}</span></div>`
    )
    .join("");
  return `<div class="cv-barsBox">${label ? `<div class="cv-barsLabel">${esc(label)}</div>` : ""}<div class="cv-bars">${bars}</div></div>`;
}

/** 새 표지 HTML. 계산 실패 등으로 만들 수 없으면 null → 기존 표지 유지 */
export function buildCoverHtml(args: {
  title: string;
  generatedAt?: string;
  input?: any;
  reportCategory: string;
  isAdult19: boolean;
  storefrontSlug?: string | null;
  origin?: string;
}): string | null {
  const calc = calcOf(args.input);
  if (!calc) return null;
  const isCouple = args.reportCategory === "couple";
  const partner = isCouple ? calcOf(args.input?.partner_input) : null;
  const product: HybridProduct | null = resolveCoverProduct(args.storefrontSlug, args.reportCategory, args.isAdult19);
  const title = product?.title || args.title;
  const image = product?.thumbnail || "/ui/custom/life-master.jpg";
  const adult = args.isAdult19;

  const { gan, ji } = calc.saju.day;
  const who = args.reportCategory === "child" ? "우리 아이" : partner ? "A" : "";
  const personBlock = (c: SajuCalcPayload, tag: string) => `
    <div class="cv-person">
      ${iconPair(c, args.origin)}
      <div class="cv-personText">
        ${tag ? `<div class="cv-tag">${esc(tag)}</div>` : ""}
        <div class="cv-ilju">${esc(c.saju.day.gan)}${esc(c.saju.day.ji)}일주 · ${esc(nicknameOf(c.saju.day.gan, c.saju.day.ji))}</div>
        <div class="cv-nature">&lsquo;${esc(GAN_NATURE[c.saju.day.gan] || "")}&rsquo;의 기운</div>
      </div>
    </div>`;

  return `<style>
.cv{height:262mm;position:relative;overflow:hidden;page-break-after:always;break-after:page;background:${adult ? "linear-gradient(160deg,#2b0f1b 0%,#190d14 70%,#141118 100%)" : "linear-gradient(160deg,#1d1a12 0%,#141417 65%,#111114 100%)"};color:#fff;font-family:"Noto Sans CJK KR","Noto Sans KR",sans-serif;display:flex;flex-direction:column}
.cv-hero{position:relative;height:${partner ? 138 : 165}mm;flex-shrink:0}
.cv-hero>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 25%}
.cv-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.05) 30%,rgba(0,0,0,.55) 70%,${adult ? "#200b15" : "#18160f"} 100%)}
.cv-brand{position:absolute;top:8mm;left:9mm;padding:1.6mm 4mm;border-radius:20mm;background:${adult ? "#dc2626" : "#e8b914"};color:${adult ? "#fff" : "#171100"};font-size:8.5pt;font-weight:900;letter-spacing:.08em}
.cv-titleBox{position:absolute;left:10mm;right:10mm;bottom:7mm}
.cv-kicker{font-size:9.5pt;font-weight:800;color:${adult ? "#fda4af" : "#f6d45f"};letter-spacing:.04em;margin-bottom:2mm}
.cv-title{font-family:"Noto Serif CJK KR","Noto Serif KR",serif;font-size:25pt;line-height:1.25;font-weight:900;letter-spacing:-.03em;margin:0;text-shadow:0 1mm 4mm rgba(0,0,0,.6)}
.cv-body{flex:1;padding:7mm 10mm 0;display:flex;flex-direction:column;gap:6mm}
.cv-person{display:flex;align-items:center;gap:6mm}
.cv-icons{display:flex;gap:2mm;flex-shrink:0}.cv-icons img{width:${partner ? 18 : 24}mm;height:${partner ? 18 : 24}mm;display:block}
.cv-tag{display:inline-block;font-size:8pt;font-weight:900;color:${adult ? "#fda4af" : "#f6d45f"};letter-spacing:.1em;margin-bottom:1mm}
.cv-ilju{font-family:"Noto Serif CJK KR","Noto Serif KR",serif;font-size:${partner ? 18 : 22}pt;font-weight:900;line-height:1.25;letter-spacing:-.02em}
.cv-nature{font-size:10pt;color:#d4d4d8;margin-top:1mm}
.cv-x{font-size:13pt;font-weight:900;color:${adult ? "#fda4af" : "#f6d45f"};margin:-2mm 0 -2mm 2mm}
.cv-barsRow{display:flex;gap:6mm}.cv-barsBox{flex:1}
.cv-barsLabel{font-size:8pt;color:#a1a1aa;font-weight:800;letter-spacing:.08em;margin-bottom:1.5mm}
.cv-bars{display:grid;grid-template-columns:repeat(5,1fr);gap:2mm}
.cv-bar{display:flex;flex-direction:column;align-items:center;gap:1.2mm}
.cv-track{width:100%;height:${partner ? 18 : 30}mm;border-radius:2mm;background:rgba(255,255,255,.07);display:flex;align-items:flex-end;overflow:hidden}
.cv-fill{width:100%}
.cv-bar span{font-size:8.4pt;font-weight:700;color:#e4e4e7}
.cv-meta{margin-top:auto;padding:4mm 10mm 7mm;display:flex;justify-content:space-between;font-size:8.5pt;color:#a1a1aa;border-top:.2mm solid rgba(255,255,255,.12)}
</style>
<section class="cv">
  <div class="cv-hero">
    <img src="${assetSrc(image, args.origin)}" alt=""/>
    <div class="cv-shade"></div>
    <div class="cv-brand">${adult ? "나의사주 · 19+ ADULT REPORT" : "나의사주 · PERSONAL REPORT"}</div>
    <div class="cv-titleBox">
      <div class="cv-kicker">${esc(who === "우리 아이" ? "우리 아이 맞춤 리포트" : partner ? "두 사람 맞춤 리포트" : "나만의 맞춤 리포트")}</div>
      <h1 class="cv-title">${esc(title)}</h1>
    </div>
  </div>
  <div class="cv-body">
    ${personBlock(calc, partner ? "A" : who === "우리 아이" ? "우리 아이" : "")}
    ${partner ? `<div class="cv-x">×</div>${personBlock(partner, "B")}` : ""}
    <div class="cv-barsRow">
      ${barsHtml(calc, partner ? `A · ${gan}${ji}일주 오행` : "오행 분포")}
      ${partner ? barsHtml(partner, `B · ${partner.saju.day.gan}${partner.saju.day.ji}일주 오행`) : ""}
    </div>
  </div>
  <div class="cv-meta"><span>${args.generatedAt ? `생성일 ${esc(args.generatedAt)}` : ""}</span><span>나의사주 PERSONAL REPORT</span></div>
</section>`;
}
