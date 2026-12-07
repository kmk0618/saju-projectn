"use client";

import type { HybridProduct } from "@/lib/hybrid-catalog";
import type { SajuCalcPayload } from "./MansePreviewCard";

/* 결제 전 무료 미리보기 공통 컴포넌트
 * - 고객 본인 만세력 값(일주·오행·강약·대운)만으로 템플릿 문장을 만든다 (LLM 호출 없음)
 * - 앞 3~4줄은 또렷하게, 이어지는 본문·목차는 흐림 + 자물쇠 배지로 가린다
 */

export interface ReportTocSummary {
  totalSections: number;
  chapters: Array<{ no: number; title: string; count: number; sections: string[] }>;
}

const CHEONGAN = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
const JIJI = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
const OHAENG = ["목", "화", "토", "금", "수"];
const OHAENG_HAN: Record<string, string> = { 목: "木", 화: "火", 토: "土", 금: "金", 수: "水" };
const OHAENG_COLOR: Record<string, string> = {
  목: "#4ade80",
  화: "#f87171",
  토: "#facc15",
  금: "#e5e7eb",
  수: "#60a5fa",
};
const GAN_NATURE: Record<string, string> = {
  갑: "곧게 뻗어 오르는 큰 나무",
  을: "어디서든 길을 찾는 덩굴과 꽃",
  병: "세상을 비추는 한낮의 태양",
  정: "어둠을 밝히는 촛불",
  무: "넓고 듬직한 큰 산",
  기: "씨앗을 키워 내는 비옥한 땅",
  경: "단단한 원석과 바위",
  신: "세공될수록 빛나는 보석",
  임: "모든 것을 품는 넓은 바다",
  계: "메마른 땅을 적시는 단비",
};
const ELEMENT_WORD: Record<string, string> = { 목: "푸른", 화: "붉은", 토: "황금빛", 금: "하얀", 수: "검은" };
const JI_ANIMAL: Record<string, string> = {
  자: "쥐",
  축: "소",
  인: "호랑이",
  묘: "토끼",
  진: "용",
  사: "뱀",
  오: "말",
  미: "양",
  신: "원숭이",
  유: "닭",
  술: "개",
  해: "돼지",
};
const STRONG_EFFECT: Record<string, string> = {
  목: "새로운 것을 시작하고 키워 가는 힘이 남다르고",
  화: "표현력과 존재감이 환하게 드러나고",
  토: "끈기 있게 버티고 지켜 내는 힘이 단단하고",
  금: "판단이 빠르고 맺고 끊음이 분명하고",
  수: "생각이 깊고 흐름을 읽는 감각이 좋고",
};
const WEAK_EFFECT: Record<string, string> = {
  목: "새 일의 첫발을 떼기까지 오래 망설이기 쉬운",
  화: "내 마음과 성과를 드러낼 타이밍을 놓치기 쉬운",
  토: "쌓아 둔 것을 지키는 힘이 약해 쉽게 흩어지기 쉬운",
  금: "정리하고 끊어야 할 때 미루기 쉬운",
  수: "멈춰서 생각을 정리할 여유가 부족해지기 쉬운",
};

type Focus =
  | "life"
  | "love"
  | "marriage"
  | "wealth"
  | "career"
  | "child"
  | "newyear"
  | "couple"
  | "reunion"
  | "adult";

function focusOf(product: HybridProduct): Focus {
  if (product.isAdult) return "adult";
  const map: Record<string, Focus> = {
    "love-destiny": "love",
    "marriage-book": "marriage",
    "wealth-peak": "wealth",
    "career-timing": "career",
    "child-report": "child",
    "child-talent": "child",
    "new-year": "newyear",
    "newyear-money": "newyear",
    "couple-compatibility": "couple",
    "reunion-match": "reunion",
  };
  return map[product.slug] || (product.requiresPartner ? "couple" : "life");
}

const SAMPLE_DIR: Record<string, string> = {
  "life-report": "life",
  "couple-compatibility": "couple",
  "child-report": "child",
  "new-year": "new-year",
};

function elementOfGan(gan: string): string {
  const i = CHEONGAN.indexOf(gan);
  return i >= 0 ? OHAENG[Math.floor(i / 2)] : "토";
}

function strengthKind(label: string): "strong" | "weak" | "even" {
  if (label.includes("강")) return "strong";
  if (label.includes("약")) return "weak";
  return "even";
}

function usefulOf(calc: SajuCalcPayload): string {
  const u = calc.useful_god_candidates;
  const raw = u?.primary ?? u?.eokbu ?? u?.johu ?? calc.ohaeng_weakest;
  const v = Array.isArray(raw) ? raw.filter(Boolean).join("·") : String(raw || "");
  return v && !/균형|중립/.test(v) ? v : calc.ohaeng_weakest || "토";
}

function currentDaeun(calc: SajuCalcPayload) {
  const age = new Date().getFullYear() - Number(calc.birth_solar?.year || 0) + 1;
  return (calc.daeun || []).find((d) => age >= d.age_start && age <= d.age_end) || null;
}

/* A 일간 → B 일간 오행 관계 */
function relationOf(a: string, b: string): "same" | "aGenB" | "bGenA" | "aCtlB" | "bCtlA" {
  const ia = OHAENG.indexOf(a);
  const ib = OHAENG.indexOf(b);
  if (ia === ib) return "same";
  if ((ia + 1) % 5 === ib) return "aGenB";
  if ((ib + 1) % 5 === ia) return "bGenA";
  if ((ia + 2) % 5 === ib) return "aCtlB";
  return "bCtlA";
}

function nicknameOf(gan: string, ji: string): string {
  return `${ELEMENT_WORD[elementOfGan(gan)] || ""} ${JI_ANIMAL[ji] || ""}`.trim();
}

function pctText(calc: SajuCalcPayload): string {
  const p = calc.strength_index?.pct;
  return typeof p === "number" ? `${calc.ilgan_strength} ${Math.round(p)}%` : calc.ilgan_strength;
}

function buildCopy(focus: Focus, calc: SajuCalcPayload, partner: SajuCalcPayload | null) {
  const gan = calc.saju.day.gan;
  const ji = calc.saju.day.ji;
  const who = focus === "child" ? "아이" : "당신";
  const s = calc.ohaeng_strongest;
  const w = calc.ohaeng_weakest;
  const kind = strengthKind(calc.ilgan_strength || "");
  const useful = usefulOf(calc);
  const du = currentDaeun(calc);
  const animal = JI_ANIMAL[ji] || ji;

  const clear: string[] = [];
  const locked: string[] = [];

  const ohaengLine =
    s && w && s !== w
      ? `가장 강한 ${s}(${OHAENG_HAN[s] || ""}) 기운 덕분에 ${STRONG_EFFECT[s] || ""}, 부족한 ${w}(${OHAENG_HAN[w] || ""}) 기운 때문에 ${WEAK_EFFECT[w] || ""} 순간이 반복됩니다.`
      : `다섯 오행이 고르게 퍼져 있어, 한쪽으로 쏠리지 않는 대신 스스로 방향을 정해 줄 기준이 무엇보다 중요합니다.`;

  if ((focus === "adult" || focus === "couple" || focus === "reunion") && partner) {
    const bGan = partner.saju.day.gan;
    const bJi = partner.saju.day.ji;
    const rel = relationOf(elementOfGan(gan), elementOfGan(bGan));
    const fire = (calc.ohaeng_distribution?.["화"] ?? 0) + (partner.ohaeng_distribution?.["화"] ?? 0);
    const water = (calc.ohaeng_distribution?.["수"] ?? 0) + (partner.ohaeng_distribution?.["수"] ?? 0);
    clear.push(
      `${gan}${ji}일주의 '${GAN_NATURE[gan]}' 기운과 상대 ${bGan}${bJi}일주의 '${GAN_NATURE[bGan]}' 기운이 만나는 조합입니다.`
    );
    if (focus === "adult") {
      const relText = {
        same: "같은 결의 기운이라 처음부터 호흡이 잘 맞지만, 주도권을 두고 은근한 신경전이 생기기 쉽습니다.",
        aGenB: "당신이 상대를 데워 주고 열어 주는 흐름이라, 당신이 먼저 다가갈수록 상대가 깊게 무장해제됩니다.",
        bGenA: "상대가 당신을 데워 주는 흐름이라, 상대의 리드에 마음을 맡길 때 가장 진한 여운이 남습니다.",
        aCtlB: "당신이 주도권을 쥐기 쉬운 텐션이라, 강약 조절에 따라 아찔함과 서운함이 갈립니다.",
        bCtlA: "상대가 분위기를 쥐기 쉬운 텐션이라, 당신이 밀고 당기는 타이밍이 케미의 온도를 결정합니다.",
      }[rel];
      clear.push(relText);
      clear.push(
        `두 원국을 합친 화(火) ${fire}개 · 수(水) ${water}개의 균형으로 보면, ${
          fire >= water
            ? "불이 먼저 붙고 빠르게 달아오르는 직진형 온도"
            : "천천히 스며들어 오래 식지 않는 몰입형 온도"
        }가 두 사람의 기본값입니다.`
      );
      clear.push(
        `그리고 가장 은밀한 자리인 일지 ${ji}(${animal})와 ${bJi}(${JI_ANIMAL[bJi] || bJi})가 만나는 지점에서 두 사람만의 진짜 속궁합이 결정됩니다.`
      );
      locked.push(
        `두 사람의 일지가 만드는 합·충의 리듬을 보면, 처음 가까워지는 순간보다 서로의 속도를 알게 된 뒤에 텐션이 한 번 더 크게 올라가는 구조입니다. 특히 ${
          fire >= water ? "뜨겁게 달아오른 뒤 식는 속도" : "천천히 데워지는 동안의 기다림"
        }을 어떻게 다루느냐가 권태기와 재점화를 가르는 핵심 분기점이 됩니다.`
      );
      locked.push(
        `상대가 무장해제되는 결정적 장면, 분위기를 단번에 깨는 금지어, 질투가 올라오는 숨은 트리거, 다시 설레게 만드는 은밀한 대화 스크립트까지 두 사람의 원국에 맞춰 섹션별로 풀어 드립니다.`
      );
    } else {
      const relText = {
        same: "같은 결의 기운이라 말이 잘 통하지만, 고집이 맞부딪히는 순간 둘 다 물러서지 않기 쉽습니다.",
        aGenB: "당신이 상대를 키워 주고 챙기는 흐름이라, 당신이 지치지 않도록 균형을 맞추는 것이 관계의 핵심입니다.",
        bGenA: "상대가 당신을 북돋아 주는 흐름이라, 그 배려를 당연하게 여기는 순간 균열이 시작됩니다.",
        aCtlB: "당신이 주도권을 쥐기 쉬운 관계라, 말투의 강약이 상대에게는 생각보다 크게 전달됩니다.",
        bCtlA: "상대가 주도권을 쥐기 쉬운 관계라, 당신이 서운함을 쌓아 두지 않고 꺼내는 방식이 중요합니다.",
      }[rel];
      clear.push(relText);
      clear.push(
        `당신의 원국은 ${s} 기운이, 상대의 원국은 ${partner.ohaeng_strongest} 기운이 가장 강해 ${
          s === partner.ohaeng_strongest
            ? "같은 지점에서 함께 과열되기 쉬운"
            : "서로에게 없는 것을 채워 줄 수 있는"
        } 조합입니다.`
      );
      clear.push(
        focus === "reunion"
          ? `두 사람이 같은 지점에서 엇갈린 이유도, 다시 이어질 수 있는 길도 바로 일지 ${ji}(${animal})와 ${bJi}(${JI_ANIMAL[bJi] || bJi})의 만남 안에 있습니다.`
          : `특히 배우자 자리인 일지 ${ji}(${animal})와 ${bJi}(${JI_ANIMAL[bJi] || bJi})의 만남이 생활 속 갈등 루프와 화해 방식을 좌우합니다.`
      );
      locked.push(
        `A의 행동이 B에게 어떻게 해석되고, B의 반응이 다시 A에게 어떤 서운함으로 돌아오는지 — 두 사람 사이에서 반복되는 상호작용 루프를 장면별로 짚어 보면, 갈등은 대부분 '${s}'와 '${partner.ohaeng_strongest}' 기운이 부딪히는 같은 지점에서 시작됩니다.`
      );
      locked.push(
        focus === "reunion"
          ? `상대가 마음을 여는 첫마디, 절대 꺼내면 안 되는 말, 두 사람의 세운·월운이 다시 맞물리는 시기와 관계 회복 4단계 프로토콜까지 이어서 정리합니다.`
          : `싸움이 커지기 전 멈추는 신호, 상황별 실제 대화 스크립트, 돈·가정 역할 분담, 1개월·3개월·1년 관계 로드맵까지 이어서 정리합니다.`
      );
    }
    return { clear, locked };
  }

  clear.push(`${who}의 원국 중심에는 ${gan}${ji}일주, 즉 '${GAN_NATURE[gan]}'의 기운이 자리 잡고 있습니다.`);
  if (focus === "child") {
    clear.push(
      kind === "strong"
        ? `일간의 힘이 ${calc.ilgan_strength} 쪽이라, 스스로 해 보게 맡겨 줄 때 자신감이 쑥쑥 자라는 기질입니다.`
        : kind === "weak"
          ? `일간의 힘이 ${calc.ilgan_strength} 쪽이라, 안정된 분위기와 믿어 주는 어른이 곁에 있을 때 실력이 크게 자라는 기질입니다.`
          : `일간의 힘이 ${calc.ilgan_strength}로 균형이 잡혀 있어, 새로운 환경에도 비교적 유연하게 적응하는 기질입니다.`
    );
  } else {
    clear.push(
      kind === "strong"
        ? `일간의 힘이 ${calc.ilgan_strength} 쪽이라, 남의 속도에 맞추기보다 스스로 판을 짜고 밀어붙일 때 운이 붙는 구조입니다.`
        : kind === "weak"
          ? `일간의 힘이 ${calc.ilgan_strength} 쪽이라, 혼자 버티기보다 맞는 사람·환경과 손잡을 때 실력이 두 배로 커지는 구조입니다.`
          : `일간의 힘이 ${calc.ilgan_strength}로 균형이 잡혀 있어, 상황에 맞게 공격과 수비를 바꿔 쓰는 감각이 좋은 구조입니다.`
    );
  }
  clear.push(ohaengLine);

  const focusLine: Record<string, string> = {
    life: "그래서 일·돈·사람 관계에서 '잘 풀릴 때'와 '막힐 때'의 이유가 분명하게 갈립니다.",
    love: `연애에서는 배우자 자리인 일지 ${ji}(${animal})의 기운이 처음 끌리는 상대와 오래 편안한 상대를 다르게 만듭니다.`,
    marriage: `결혼운에서는 배우자 자리인 일지 ${ji}(${animal})가 결혼 생활의 온도와 배우자 복을 가늠하는 핵심 열쇠입니다.`,
    wealth: `재물도 이 균형을 따라 들어오는 길과 새는 길이 정해져 있어, ${
      kind === "strong" ? "판을 키우는 사업·투자형" : "꾸준히 쌓아 올리는 전문성·월급형"
    } 수익 구조가 먼저 읽힙니다.`,
    career: `일하는 방식도 이 균형을 따라 갈리는데, 당신의 원국은 ${
      kind === "strong" ? "독립·주도형 역할에서 성과가 커지는" : "좋은 조직·파트너 안에서 빛나는"
    } 쪽으로 먼저 읽힙니다.`,
    child: "그래서 같은 말이라도 순서와 말투에 따라 아이에게는 전혀 다르게 전달됩니다.",
    newyear:
      s === "화" || s === "토"
        ? `2027 정미년(丁未年)은 화(火)·토(土) 기운이 강한 해라, 이미 강한 ${s} 기운이 더해져 과열을 조심해야 할 달이 분명히 생깁니다.`
        : w === "화" || w === "토"
          ? `2027 정미년(丁未年)은 화(火)·토(土) 기운이 강한 해라, 부족했던 ${w} 기운이 채워지며 기회가 열리는 달이 분명히 생깁니다.`
          : "2027 정미년(丁未年)의 화(火)·토(土) 기운이 원국과 만나는 지점에서 기회의 달과 방어의 달이 뚜렷하게 갈립니다.",
  };
  clear.push(focusLine[focus] || focusLine.life);

  locked.push(
    du
      ? `지금 흐르는 ${du.gan}${du.ji} 대운(${du.age_start}~${du.age_end}세)은 원국의 ${s} 기운과 맞물리며 ${who}의 삶에 방향 전환을 요구하는 구간입니다. 이 시기에는 보완 오행인 ${useful} 기운을 생활 속에서 의식적으로 채울수록 막혀 있던 흐름이 눈에 띄게 풀립니다.`
      : `원국에서 보완이 필요한 ${useful} 기운을 생활 속에서 의식적으로 채울수록, ${who}에게 반복되던 막힘이 눈에 띄게 풀리는 흐름입니다.`
  );
  const lockedFocus: Record<string, string> = {
    life: "직업·재물·인간관계를 각각 어떤 순서로 정비해야 하는지, 향후 10년 대운에서 가장 크게 치고 나갈 시기와 반드시 방어해야 할 시기까지 이어서 정리합니다.",
    love: "반복되는 연애 패턴이 시작되는 지점, 나를 행복하게 하는 인연과 피해야 할 관계의 기질, 인연이 강하게 들어오는 시기까지 이어서 정리합니다.",
    marriage: "결혼 후 안정감이 커지는 배우자 유형, 결혼 결정 전 꼭 확인할 조건, 결혼운이 열리는 골든 타임까지 이어서 정리합니다.",
    wealth: "돈이 새는 누수 패턴과 막는 원칙, 나에게 맞는 수익 모델, 향후 10년 중 자산이 도약하는 대운·세운 구간까지 이어서 정리합니다.",
    career: "지금 이직·독립을 밀어붙여도 되는지, 기반을 다져야 하는지 판단 기준과 커리어 상승기·귀인운이 들어오는 분기별 전략까지 이어서 정리합니다.",
    child: "아이에게 해 주면 좋은 말과 피해야 할 말, 아이 맞춤 학습 순서와 진로 씨앗, 1개월·3개월·1년 성장 로드맵까지 이어서 정리합니다.",
    newyear: "1월부터 12월까지 일·돈·관계 흐름을 월별로 짚고, 가장 좋은 달과 조심할 달의 실행 체크리스트까지 이어서 정리합니다.",
  };
  locked.push(lockedFocus[focus] || lockedFocus.life);
  return { clear, locked };
}

function GanJiIcon({ gan, ji }: { gan: string; ji: string }) {
  const gi = CHEONGAN.indexOf(gan);
  const ji2 = JIJI.indexOf(ji);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, flexShrink: 0 }}>
      <img
        src={gi >= 0 ? `/ui/saju/icon-2/tiangan/${gi}.png` : "/ui/saju/icon-2/tiangan/none.png"}
        alt={gan}
        style={{ width: 52, height: 52, display: "block" }}
      />
      <img
        src={ji2 >= 0 ? `/ui/saju/icon-2/jiji/${ji2}.png` : "/ui/saju/icon-2/jiji/none.png"}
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
  const totalEl = Object.values(calc.ohaeng_distribution || {}).reduce((a, b) => a + b, 0) || 1;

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
            {OHAENG.map((k) => {
              const cnt = calc.ohaeng_distribution?.[k] ?? 0;
              const pct = Math.round((cnt / totalEl) * 100);
              return (
                <div key={k} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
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
                        height: `${Math.max(6, pct)}%`,
                        background: OHAENG_COLOR[k],
                        opacity: k === calc.ohaeng_strongest ? 1 : 0.6,
                      }}
                    />
                  </div>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: "#e4e4e7" }}>
                    {k}
                    {OHAENG_HAN[k]} {cnt}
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
