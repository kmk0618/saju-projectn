"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  QCAT_OPTIONS,
  REGIONS,
  type HybridProduct,
} from "@/lib/hybrid-catalog";
import {
  type BirthProfileRow,
  ensurePortOneLoaded,
  getBrowserSupabase,
  readPendingPayment,
  writePendingPayment,
} from "@/lib/browser-supabase";
import { MansePreviewCard, type SajuCalcPayload } from "./MansePreviewCard";
import { PaidPreviewTeaser, ReportPagesPeek, type ReportTocSummary } from "./PaidPreviewTeaser";
import { getMetaAttribution, trackMetaCustom, trackMetaEvent } from "@/lib/meta-pixel";

interface PersonForm {
  birthDate: string; // YYYY.MM.DD
  calendarType: "solar" | "lunar" | "lunarLeap";
  gender: "남" | "여";
  hour: string;
  minute: string;
  unknownTime: boolean;
  regionIndex: number;
}

const DEFAULT_PERSON = (gender: "남" | "여" = "여"): PersonForm => ({
  birthDate: "",
  calendarType: "solar",
  gender,
  hour: "12",
  minute: "0",
  unknownTime: false,
  regionIndex: 0,
});

function maskDate(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}.${digits.slice(4)}`;
  return `${digits.slice(0, 4)}.${digits.slice(4, 6)}.${digits.slice(6, 8)}`;
}

function parsePersonPayload(
  p: PersonForm,
  qcat?: string,
  question?: string,
  reportTheme?: string
) {
  if (!/^\d{4}\.\d{2}\.\d{2}$/.test(p.birthDate)) {
    throw new Error("생년월일을 8자리 숫자로 입력해 주세요. (예: 1990.05.15)");
  }
  const [y, m, d] = p.birthDate.split(".").map(Number);
  const reg = REGIONS[p.regionIndex] || REGIONS[0];
  return {
    y,
    m,
    d,
    h: p.unknownTime ? null : Number(p.hour),
    mi: p.unknownTime ? 0 : Number(p.minute || 0),
    unknown_time: p.unknownTime,
    calendar_type: p.calendarType,
    gender: p.gender,
    region: reg.lon,
    region_name: reg.name,
    qcat: qcat || "",
    question: question || "",
    ...(reportTheme ? { report_theme: reportTheme } : {}),
  };
}

interface IlganProfile {
  stickerTags: string[];
  reverseCharm: string;
  loveTags: string[];
  loveQuote: string;
  loveTrigger: string;
  loveRedFlag: string;
  bestMatch: string;
  charmName: string;
  charmEmoji: string;
  luckyColor: string;
  luckyRitual: string;
  charmDesc: string;
}

const ILGAN_TAGS: Record<string, IlganProfile> = {
  갑: {
    stickerTags: ["곧은 소신파", "타고난 개척자", "겉강속여", "책임감 최상", "성장 중독", "의리 끝판왕"],
    reverseCharm: "단호해 보이지만 내 사람이 울면 제일 먼저 무너지는 순정파예요.",
    loveTags: ["직진 고백형", "든든한 보호본능", "자존심 스크래치 주의", "약속 칼같이 지킴", "은근한 질투쟁이", "느리지만 진심"],
    loveQuote: "한 번 마음을 열면 큰 나무처럼 묵직하게 상대를 지키는 직진형입니다. 자존심이 강해 서운함을 쉽게 꺼내지 못하지만, 상대의 진심 어린 칭찬 한마디에 순식간에 무장해제됩니다.",
    loveTrigger: "내 결정을 진심으로 믿고 “역시 너밖에 없어”라고 눈 맞춰 줄 때",
    loveRedFlag: "애매한 밀당이나 다른 사람과 비교하며 자존심을 건드리는 말투",
    bestMatch: "기토(己土) · 계수(癸水) 일간",
    charmName: "네잎 클로버 성장 부적",
    charmEmoji: "🍀",
    luckyColor: "딥 포레스트 그린 · 아이보리",
    luckyRitual: "아침 창문을 열고 3분 환기하며 오늘 끝낼 핵심 1가지를 종이에 적기",
    charmDesc: "곧게 뻗어 오르는 거목의 기운에 유연한 물길을 열어 주는 개운 카드입니다. 혼자 다 짊어지려던 어깨의 힘을 빼고, 나에게 꼭 맞는 귀인과 손을 잡을 때 2027년 큰 도약이 열립니다.",
  },
  을: {
    stickerTags: ["유연한 적응력", "섬세한 공감러", "은근한 외유내강", "센스 만점", "인복 부자", "감성+현실"],
    reverseCharm: "부드럽게 웃어 넘겨도 속으로는 이미 3수 앞까지 계산 끝낸 실속파예요.",
    loveTags: ["자연스러운 스며듦", "눈치 백단 배려", "다정한 스킨십 선호", "차가운 말투에 상처", "은근한 집착 매력", "오래 가는 정"],
    loveQuote: "상대의 감정선과 말투 변화를 누구보다 빠르게 읽고 자연스럽게 스며드는 매력형입니다. 부드러워 보이지만 속에는 확고한 기준이 있어, 존중받는다고 느낄 때 깊은 신뢰와 애정을 쏟아냅니다.",
    loveTrigger: "내가 흘린 사소한 취향을 기억해 깜짝 챙겨 줄 때",
    loveRedFlag: "무성의한 단답과 감정 없이 툭 던지는 차가운 팩폭",
    bestMatch: "경금(庚金) · 병화(丙火) 일간",
    charmName: "봄바람 연꽃 귀인 부적",
    charmEmoji: "🌸",
    luckyColor: "로즈 핑크 · 소프트 골드",
    luckyRitual: "책상 위에 작은 생화나 따뜻한 조명 하나를 두고 하루를 시작하기",
    charmDesc: "덩굴처럼 어떤 환경에서도 길을 찾아내는 생명력에 단단한 버팀목을 더해 주는 카드입니다. 주변 눈치 보느라 미뤄 둔 내 욕심을 먼저 챙길 때 2027년 진짜 인복과 재물이 따라옵니다.",
  },
  병: {
    stickerTags: ["태양급 존재감", "솔직·화끈함", "분위기 메이커", "초고속 결단", "표현력 부자", "열정 직진"],
    reverseCharm: "활활 타오르다가도 밤이 되면 혼자 조용히 감성에 젖는 반전 여림이 있어요.",
    loveTags: ["티 나는 로맨티스트", "밀당 절대 불가", "스킨십 온도 최상", "솔직한 애정표현", "식으면 뒤도 안 돌아봄", "함께 빛나는 연애"],
    loveQuote: "좋아하는 마음이 생기면 표정과 말투에서 온몸으로 티가 나는 뜨거운 로맨티스트입니다. 애매한 썸보다 솔직한 직진을 선호하며, 밝은 에너지와 유머가 통하는 인연에게 강하게 끌립니다.",
    loveTrigger: "내 열정과 웃음에 눈빛을 반짝이며 진심으로 호응해 줄 때",
    loveRedFlag: "속마음을 숨긴 채 빙빙 돌리거나 김빠지게 만드는 냉소적 태도",
    bestMatch: "신금(辛金) · 임수(壬水) 일간",
    charmName: "황금 태양 도약 부적",
    charmEmoji: "☀️",
    luckyColor: "미드나잇 네이비 · 실버",
    luckyRitual: "중요한 결정을 내리기 전 시원한 물 한 잔을 마시며 10분만 숨 고르기",
    charmDesc: "한낮의 태양처럼 판을 뒤집는 추진력에 차분한 수(水)의 냉정함을 더해 주는 카드입니다. 여러 불씨를 동시에 지피기보다 가장 빛나는 하나에 화력을 모을 때 2027년 눈부신 결실이 열립니다.",
  },
  정: {
    stickerTags: ["따뜻한 촛불 감성", "예리한 직관력", "속 깊은 배려", "은근한 고집", "미적 감각 최상", "헌신적 몰입"],
    reverseCharm: "조용히 듣고만 있다가 핵심 한마디로 분위기를 단숨에 정리하는 숨은 강자예요.",
    loveTags: ["은근한 눈빛 유혹", "깊은 밤 대화 선호", "내 사람에게 올인", "서운함 쌓이면 폭발", "감성적인 스킨십", "한결같은 온기"],
    loveQuote: "말수는 과하지 않아도 상대가 필요한 온기를 귀신같이 채워 주는 깊은 감성파입니다. 마음을 열기까지 신중하지만, 한 번 내 사람으로 품으면 누구보다 뜨겁고 섬세하게 사랑합니다.",
    loveTrigger: "시끄러운 자리보다 둘만의 고요한 공간에서 깊은 속마음을 나눌 때",
    loveRedFlag: "내 섬세한 배려를 당연하게 여기고 가볍게 넘겨 버리는 무심함",
    bestMatch: "임수(壬水) · 갑목(甲木) 일간",
    charmName: "붉은 동백 온기 부적",
    charmEmoji: "🌺",
    luckyColor: "버건디 레드 · 웜 베이지",
    luckyRitual: "잠들기 전 5분, 은은한 조명 아래 머릿속 걱정을 노트에 털어내고 잠들기",
    charmDesc: "어둠을 밝히는 촛불의 집중력에 흔들리지 않는 바람막이를 세워 주는 카드입니다. 남의 감정을 떠안느라 지친 마음을 먼저 달래 줄 때, 2027년 당신만의 독보적인 매력이 빛납니다.",
  },
  무: {
    stickerTags: ["듬직한 태산", "흔들림 없는 중심", "신뢰감 100%", "넓은 포용력", "묵직한 한 방", "현실 해결사"],
    reverseCharm: "무뚝뚝해 보여도 한 번 챙기기로 한 사람은 끝까지 책임지는 순애보예요.",
    loveTags: ["안정감 최우선", "말보다 행동으로 증명", "느리게 달아올라 오래감", "가벼운 어장 극혐", "든든한 생활력 연애", "신뢰 깨지면 끝"],
    loveQuote: "잠깐의 자극보다 오래 곁을 지킬 수 있는 믿음과 안정감을 가장 중시합니다. 화려한 멘트는 서툴러도 결정적인 순간에 행동으로 책임을 다해 연인의 가장 단단한 버팀목이 됩니다.",
    loveTrigger: "겉치레 없이 진솔하게 자기 약점까지 털어놓으며 기대어 올 때",
    loveRedFlag: "말과 행동이 다르고 감정 기복으로 상대를 시험하려는 태도",
    bestMatch: "계수(癸水) · 갑목(甲木) 일간",
    charmName: "황금 산맥 안정 부적",
    charmEmoji: "⛰️",
    luckyColor: "에메랄드 그린 · 골드",
    luckyRitual: "주말에 한 번은 익숙한 동네를 벗어나 새로운 길로 20분 산책하기",
    charmDesc: "큰 산처럼 사람을 모으는 신뢰감에 새로운 바람과 물길을 불어넣는 카드입니다. 지나치게 신중해 놓치던 기회를 2027년엔 가볍게 첫 발부터 내디딜 때 큰 재물과 인연이 열립니다.",
  },
  기: {
    stickerTags: ["따뜻한 포용력", "실속 만점 현실파", "디테일 챙김왕", "깊은 속내", "꾸준한 축적력", "부드러운 카리스마"],
    reverseCharm: "다 받아 주는 것 같지만 마음속 선을 넘는 순간 칼같이 정리하는 단단함이 있어요.",
    loveTags: ["기억력 천재 연인", "일상 챙김 로맨스", "편안한 밀착 케미", "속으로 끙끙 앓는 편", "현실적 미래 설계", "갈수록 깊어지는 정"],
    loveQuote: "상대의 작은 습관과 좋아하는 음식까지 기억해 조용히 챙겨 주는 세심한 연인입니다. 다정함과 현실 감각을 동시에 갖춰, 시간이 지날수록 대체 불가능한 편안함과 깊은 신뢰를 만듭니다.",
    loveTrigger: "내가 말하지 않은 피로를 알아채고 먼저 따뜻한 손길을 내밀어 줄 때",
    loveRedFlag: "배려를 호구처럼 이용하거나 미래 계획 없이 즉흥적으로만 구는 모습",
    bestMatch: "갑목(甲木) · 병화(丙火) 일간",
    charmName: "풍요의 황금 이삭 부적",
    charmEmoji: "🌾",
    luckyColor: "테라코타 · 선샤인 옐로우",
    luckyRitual: "하루에 한 번은 남을 위한 일이 아닌 오직 나만의 작은 사치 즐기기",
    charmDesc: "씨앗을 심으면 반드시 열매로 키워 내는 비옥한 땅의 기운을 깨우는 카드입니다. 남 챙기느라 미뤄 둔 내 이름과 실력을 전면에 드러낼수록 2027년 알찬 수확이 쏟아집니다.",
  },
  경: {
    stickerTags: ["단단한 결단력", "호불호 확실", "의리 최우선", "시원한 추진력", "독립성 최강", "반전 츤데레"],
    reverseCharm: "겉으로는 칼같고 쿨해 보여도 내 편 앞에서는 누구보다 허당미 넘치는 츤데레예요.",
    loveTags: ["쿨한 척 속정 깊음", "애매한 관계 딱 질색", "강한 리드 매력", "거짓말 절대 용납 불가", "반전 다정 스킨십", "한 번 정하면 직진"],
    loveQuote: "애매하게 재고 따지는 관계를 싫어하고 호불호가 분명합니다. 겉은 차갑고 시크해 보여도 한 번 내 사람이라고 선을 긋는 순간, 그 누구보다 단단하고 화끈하게 편이 되어 주는 반전 매력이 있습니다.",
    loveTrigger: "돌려 말하지 않고 솔직·담백하게 내 눈을 보며 마음을 전해 올 때",
    loveRedFlag: "우유부단하게 양다리 걸치거나 앞뒤가 다른 변명 늘어놓기",
    bestMatch: "을목(乙木) · 정화(丁火) 일간",
    charmName: "백금 열쇠 돌파 부적",
    charmEmoji: "🔑",
    luckyColor: "크림슨 레드 · 플래티넘 실버",
    luckyRitual: "오래 묵혀 둔 책상 서랍이나 파일 하나를 과감히 비워 새 흐름 만들기",
    charmDesc: "단단한 원석을 명검으로 벼려 내는 돌파력의 카드입니다. 2027년에는 완벽한 타이밍을 기다리기보다 부드러운 대화 한 스푼을 얹어 밀어붙일 때 막혀 있던 문이 시원하게 열립니다.",
  },
  신: {
    stickerTags: ["빛나는 보석 감각", "예리한 안목", "깔끔 완벽주의", "자존심 강함", "디테일 장인", "고급 취향"],
    reverseCharm: "까다로워 보이지만 진심으로 인정한 상대에게는 애교와 다정함이 넘쳐나요.",
    loveTags: ["높은 안목의 로맨스", "매너·향기·분위기 중시", "은근한 도화 매력", "무례함에 즉각 식음", "섬세한 촉감 케미", "인정받으면 올인"],
    loveQuote: "취향과 기준이 뚜렷해 아무에게나 쉽게 마음을 주지 않지만, 지적인 대화와 깔끔한 매너를 갖춘 상대에게는 깊이 빠져듭니다. 스칠 듯 말 듯한 세련된 텐션 속에서 가장 크게 설렙니다.",
    loveTrigger: "내 섬세한 취향과 디테일을 단번에 알아보고 감탄해 줄 때",
    loveRedFlag: "눈치 없는 무례함, 지저분한 태도, 약속을 가볍게 여기는 모습",
    bestMatch: "병화(丙火) · 임수(壬水) 일간",
    charmName: "다이아 별빛 집중 부적",
    charmEmoji: "💎",
    luckyColor: "로열 블루 · 샴페인 골드",
    luckyRitual: "하루를 시작할 때 손목이나 옷깃에 기분 좋은 시그니처 향기 더하기",
    charmDesc: "세공될수록 눈부시게 빛나는 보석의 가치를 세상에 드러내는 카드입니다. 스스로에게 들이대던 까다로운 잣대를 잠시 내려놓을 때, 2027년 가장 우아한 인연과 보상이 찾아옵니다.",
  },
  임: {
    stickerTags: ["깊은 지혜·통찰", "넓은 포용력", "자유로운 영혼", "창의력 폭발", "유연한 임기응변", "신비로운 매력"],
    reverseCharm: "어디로 튈지 모르는 자유인 같지만 결정적 순간엔 누구보다 깊은 속내를 보여줘요.",
    loveTags: ["스케일 큰 연애", "구속·집착 금물", "지적인 티키타카 중독", "미스터리한 끌림", "깊은 밤 솔직한 교감", "존중받을수록 올인"],
    loveQuote: "넓은 바다처럼 상대를 통째로 이해하는 스케일 큰 연애를 합니다. 숨 막히는 통제에는 금세 멀어지지만, 서로의 자유를 존중하면서 지적으로 통할 때 강렬하고 깊은 인연으로 빠져듭니다.",
    loveTrigger: "밤새 이야기해도 지루하지 않을 만큼 생각의 결이 깊게 통할 때",
    loveRedFlag: "일거수일투족을 의심하고 틀 안에 가두려는 답답한 통제",
    bestMatch: "정화(丁火) · 무토(戊土) 일간",
    charmName: "청룡 파도 지혜 부적",
    charmEmoji: "🌊",
    luckyColor: "웜 앰버 · 딥 인디고",
    luckyRitual: "떠오른 영감을 흘려보내지 말고 스마트폰 메모장에 바로 3줄 기록하기",
    charmDesc: "거대한 바다처럼 기회와 정보를 끌어들이는 지혜에 단단한 제방을 더해 주는 카드입니다. 넓어진 관심사 중 진짜 돈과 행복이 되는 한 줄기에 집중할 때 2027년 큰 물결을 탑니다.",
  },
  계: {
    stickerTags: ["촉촉한 감성파", "귀신같은 직관", "조용한 배려심", "깊은 내면 세계", "경청의 달인", "은근한 센스쟁이"],
    reverseCharm: "여리고 순해 보여도 상대의 거짓말은 3초 만에 간파하는 날카로운 눈을 가졌어요.",
    loveTags: ["촉으로 읽는 연애", "은밀하고 깊은 교감", "섬세한 감정선", "진심 없는 말 바로 간파", "부드러운 밀착 스킨십", "잔상이 오래 남는 매력"],
    loveQuote: "상대의 말투와 눈빛의 미세한 떨림까지 감지하는 공감 능력자입니다. 요란하게 다가가지 않아도 이슬비처럼 잔잔하게 스며들어, 시간이 흐를수록 상대가 절대 잊지 못할 진한 여운을 남깁니다.",
    loveTrigger: "굳이 길게 설명하지 않아도 내 눈빛만 보고 속마음을 알아줄 때",
    loveRedFlag: "진심 없는 겉치레 멘트와 내 감정을 예민하다고 치부하는 태도",
    bestMatch: "무토(戊土) · 병화(丙火) 일간",
    charmName: "무지개 이슬 행운 부적",
    charmEmoji: "🌈",
    luckyColor: "코랄 핑크 · 골든 옐로우",
    luckyRitual: "하루 10분 따뜻한 차를 마시며 스마트폰을 내려놓고 내 감정에 집중하기",
    charmDesc: "메마른 땅을 적시는 단비처럼 사람들의 마음을 움직이는 섬세함에 따뜻한 햇볕을 더해 주는 카드입니다. 혼자 삼키던 생각을 부드럽게 표현할 때 2027년 뜻밖의 귀인과 행운이 스며듭니다.",
  },
};

function PersonInputGroup({
  title,
  value,
  onChange,
  profiles,
  selectedProfileId,
  onPickProfile,
}: {
  title: string;
  value: PersonForm;
  onChange: (next: PersonForm) => void;
  profiles: BirthProfileRow[];
  selectedProfileId: string | null;
  onPickProfile: (p: BirthProfileRow | null) => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <h2
        style={{
          margin: 0,
          fontSize: 19,
          fontFamily: "OneStoreMobileGothicBody, Pretendard, sans-serif",
          color: "#ffffff",
        }}
      >
        {title}
      </h2>

      {profiles.length > 0 && (
        <div className="sl-field">
          <span style={{ fontSize: 12.5, color: "#a1a1aa" }}>저장된 프로필 불러오기</span>
          <div className="sl-chip-row">
            <button
              type="button"
              className={`sl-chip ${!selectedProfileId ? "active" : ""}`}
              onClick={() => onPickProfile(null)}
            >
              직접 입력
            </button>
            {profiles.map((pf) => (
              <button
                key={pf.id}
                type="button"
                className={`sl-chip ${selectedProfileId === pf.id ? "active" : ""}`}
                onClick={() => onPickProfile(pf)}
              >
                {pf.label} ({pf.birth_year}.{String(pf.birth_month).padStart(2, "0")}.
                {String(pf.birth_day).padStart(2, "0")})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Gender */}
      <div className="sl-field">
        <label className="sl-label">성별</label>
        <div className="sl-gender-row">
          <button
            type="button"
            className={`sl-gender-btn ${value.gender === "남" ? "active" : ""}`}
            onClick={() => onChange({ ...value, gender: "남" })}
          >
            남성
          </button>
          <button
            type="button"
            className={`sl-gender-btn ${value.gender === "여" ? "active" : ""}`}
            onClick={() => onChange({ ...value, gender: "여" })}
          >
            여성
          </button>
        </div>
      </div>

      {/* BirthDate + Calendar */}
      <div className="sl-field">
        <div className="sl-label-row">
          <label className="sl-label">생년월일</label>
          <select
            value={value.calendarType}
            onChange={(e) =>
              onChange({
                ...value,
                calendarType: e.target.value as "solar" | "lunar" | "lunarLeap",
              })
            }
            style={{
              background: "#27272a",
              color: "#fafafa",
              border: "1px solid rgba(255,255,255,0.18)",
              borderRadius: 6,
              padding: "4px 8px",
              fontSize: 13,
            }}
          >
            <option value="solar">양력</option>
            <option value="lunar">음력(평달)</option>
            <option value="lunarLeap">음력(윤달)</option>
          </select>
        </div>
        <input
          type="text"
          inputMode="numeric"
          className="sl-input"
          placeholder="1990.05.15"
          maxLength={10}
          value={value.birthDate}
          onChange={(e) => onChange({ ...value, birthDate: maskDate(e.target.value) })}
        />
      </div>

      {/* Birth Time + Region */}
      <div className="sl-field">
        <div className="sl-label-row">
          <label className="sl-label">태어난 시간 (지역시 자동 보정)</label>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 13,
              color: "#d4d4d8",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={value.unknownTime}
              onChange={(e) => onChange({ ...value, unknownTime: e.target.checked })}
              style={{ accentColor: "#65f0f0", width: 16, height: 16 }}
            />
            시간 모름
          </label>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.25fr", gap: 8 }}>
          <select
            className="sl-select"
            disabled={value.unknownTime}
            value={value.hour}
            onChange={(e) => onChange({ ...value, hour: e.target.value })}
          >
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={String(h)}>
                {String(h).padStart(2, "0")}시
              </option>
            ))}
          </select>
          <select
            className="sl-select"
            disabled={value.unknownTime}
            value={value.minute}
            onChange={(e) => onChange({ ...value, minute: e.target.value })}
          >
            {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((mi) => (
              <option key={mi} value={String(mi)}>
                {String(mi).padStart(2, "0")}분
              </option>
            ))}
          </select>
          <select
            className="sl-select"
            disabled={value.unknownTime}
            value={value.regionIndex}
            onChange={(e) => onChange({ ...value, regionIndex: Number(e.target.value) })}
          >
            {REGIONS.map((r, idx) => (
              <option key={r.name} value={idx}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

export function CheckoutFlowClient({
  product,
  toc,
}: {
  product: HybridProduct;
  toc?: ReportTocSummary | null;
}) {
  const [person, setPerson] = useState<PersonForm>(() => DEFAULT_PERSON("여"));
  const [partner, setPartner] = useState<PersonForm>(() => DEFAULT_PERSON("남"));
  const [qcat, setQcat] = useState<string>(product.defaultQcat);
  const [question, setQuestion] = useState<string>("");

  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<BirthProfileRow[]>([]);
  const [selfProfileId, setSelfProfileId] = useState<string | null>(null);
  const [partnerProfileId, setPartnerProfileId] = useState<string | null>(null);

  const [previewCalc, setPreviewCalc] = useState<SajuCalcPayload | null>(null);
  const [partnerCalc, setPartnerCalc] = useState<SajuCalcPayload | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Checkout state
  const [guestEmail, setGuestEmail] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [couponNote, setCouponNote] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    amount_krw: number;
    discount_krw: number;
  } | null>(null);
  const [couponOpen, setCouponOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payStatus, setPayStatus] = useState("");
  const [pendingExists, setPendingExists] = useState(false);

  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    trackMetaEvent("ViewContent", {
      content_name: product.title,
      content_ids: [product.slug],
      content_type: "product",
      value: Number(product.price || 0),
      currency: "KRW",
    });
  }, [product.slug, product.title, product.price]);

  useEffect(() => {
    setPendingExists(Boolean(readPendingPayment()));
    const sb = getBrowserSupabase();
    sb.auth.getSession().then(async ({ data }) => {
      const sess = data.session;
      if (sess?.user) {
        setUser({ id: sess.user.id, email: sess.user.email });
        setAccessToken(sess.access_token);
        const { data: rows } = await sb
          .from("birth_profiles")
          .select("*")
          .order("is_primary", { ascending: false });
        if (rows && rows.length > 0) {
          setProfiles(rows as BirthProfileRow[]);
        }
      }
    });
  }, []);

  const applyProfileToForm = (
    pf: BirthProfileRow | null,
    setter: (p: PersonForm) => void,
    idSetter: (id: string | null) => void,
    fallbackGender: "남" | "여"
  ) => {
    if (!pf) {
      setter(DEFAULT_PERSON(fallbackGender));
      idSetter(null);
      return;
    }
    const rIdx = Math.max(
      0,
      REGIONS.findIndex((r) => r.name === pf.region_name)
    );
    setter({
      birthDate: `${pf.birth_year}.${String(pf.birth_month).padStart(2, "0")}.${String(
        pf.birth_day
      ).padStart(2, "0")}`,
      calendarType: pf.calendar_type || "solar",
      gender: pf.gender === "male" || pf.gender === "남" ? "남" : "여",
      hour: pf.birth_hour != null ? String(pf.birth_hour) : "12",
      minute: pf.birth_minute != null ? String(pf.birth_minute) : "0",
      unknownTime: pf.unknown_time || pf.birth_hour === null,
      regionIndex: rIdx,
    });
    idSetter(pf.id);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    try {
      const inputPayload = parsePersonPayload(person, qcat, question);
      const partnerPayload = product.requiresPartner ? parsePersonPayload(partner) : null;

      setAnalyzing(true);
      const res = await fetch("/api/saju-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: inputPayload,
          partner_input: partnerPayload,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "만세력 계산에 실패했습니다.");
      }

      setPreviewCalc(json.calculation);
      setPartnerCalc(json.partnerCalculation || null);
      trackMetaEvent("Lead", {
        content_name: product.title,
        content_ids: [product.slug],
        content_category: product.isFree ? "free_saju" : "saju_preview",
        value: Number(product.price || 0),
        currency: "KRW",
      });
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleApplyCoupon = async () => {
    if (!product.backendSlug) return;
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponNote("쿠폰 코드를 입력해 주세요.");
      setAppliedCoupon(null);
      return;
    }
    setCouponNote("쿠폰을 확인하고 있습니다...");
    try {
      const r = await fetch("/api/payment/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_slug: product.backendSlug, coupon_code: code }),
      });
      const data = await r.json();
      if (!r.ok || !data.ok) {
        const map: Record<string, string> = {
          INVALID_COUPON: "사용할 수 없는 쿠폰입니다.",
          COUPON_EXPIRED: "유효기간이 지난 쿠폰입니다.",
          COUPON_NOT_APPLICABLE: "이 상품에 적용할 수 없는 쿠폰입니다.",
        };
        throw new Error(map[data.error] || "쿠폰 확인에 실패했습니다.");
      }
      setAppliedCoupon({
        code,
        amount_krw: Number(data.amount_krw),
        discount_krw: Number(data.discount_krw),
      });
      setCouponNote(
        `${Number(data.discount_krw).toLocaleString("ko-KR")}원 할인 적용 · 최종 ${Number(
          data.amount_krw
        ).toLocaleString("ko-KR")}원`
      );
    } catch (err: unknown) {
      setAppliedCoupon(null);
      setCouponNote(err instanceof Error ? err.message : "쿠폰 확인 오류");
    }
  };

  const handleRecoverPayment = async () => {
    const pending = readPendingPayment();
    if (!pending) return;
    setPaying(true);
    setPayStatus("이전 결제 승인 내역을 확인하는 중...");
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await fetch("/api/payment/complete", {
        method: "POST",
        headers,
        body: JSON.stringify({
          order_id: pending.order_id,
          merchant_uid: pending.merchant_uid,
          imp_uid: pending.imp_uid || "",
          guest_token: pending.guest_token,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error((data?.error || "결제 확인 실패") + (data?.detail ? ` : ${data.detail}` : ""));
      }
      writePendingPayment(null);
      setPendingExists(false);
      trackMetaEvent(
        "Purchase",
        {
          content_name: product.title,
          content_ids: [product.slug],
          content_type: "product",
          value: Number(data.amount_krw || product.price || 0),
          currency: "KRW",
          order_id: pending.order_id,
        },
        pending.order_id
      );
      window.location.href = `/guest-report.html?token=${encodeURIComponent(
        data.guest_token || pending.guest_token
      )}`;
    } catch (err: unknown) {
      setPayStatus(err instanceof Error ? err.message : "결제 복구 실패");
    } finally {
      setPaying(false);
    }
  };

  // 결제 이탈 원인 측정: 픽셀 커스텀 이벤트 + 서버 텔레그램(기존 오류 알림 경로)
  const reportCheckoutFail = (stage: string, message: string) => {
    trackMetaCustom("CheckoutFail", {
      stage,
      reason: message.slice(0, 100),
      content_name: product.title,
      content_ids: [product.slug],
      value: Number(finalPrice || 0),
      currency: "KRW",
    });
    try {
      const a = getMetaAttribution();
      fetch("/api/checkout-event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          stage,
          message: message.slice(0, 300),
          product: product.slug,
          utm: [a.utm_source, a.utm_campaign, a.utm_content].filter(Boolean).join(" / "),
        }),
      }).catch(() => {});
    } catch {
      // never block UX on analytics error
    }
  };

  const handleCheckoutClick = () => {
    trackMetaEvent("AddToCart", {
      content_name: product.title,
      content_ids: [product.slug],
      content_type: "product",
      value: Number(finalPrice || 0),
      currency: "KRW",
    });
    handlePortOneCheckout();
  };

  const handlePortOneCheckout = async () => {
    if (!product.backendSlug) return;
    setPayStatus("");

    let stage = "input_invalid";
    try {
      const effectiveQuestion = product.isAdult
        ? question.trim()
          ? question.trim().includes("19금") || question.trim().includes("속궁합")
            ? question.trim()
            : `[19금 속궁합] ${question.trim()}`
          : `[19금 속궁합] ${product.defaultQuestionHint.replace(/^예\)\s*/, "")}`
        : question.trim() || `[${product.shortTitle}] ${product.defaultQuestionHint.replace(/^예\)\s*/, "")}`;
      const inputPayload = parsePersonPayload(
        person,
        qcat,
        effectiveQuestion,
        product.isAdult ? "adult-19" : undefined
      );
      const partnerPayload = product.requiresPartner ? parsePersonPayload(partner) : null;

      const isGuest = !user;
      const email = guestEmail.trim().toLowerCase();
      if (isGuest && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setPayStatus("리포트를 받아보실 이메일 주소를 정확히 입력해 주세요.");
        reportCheckoutFail("email_invalid", email ? "이메일 형식 오류" : "이메일 미입력");
        return;
      }

      setPaying(true);

      // Existing 0원 test bypass for owner's test email (exact match to saju.html!)
      if (isGuest && email === "lovemk0618@naver.com") {
        stage = "test_order";
        setPayStatus("0원 테스트 주문을 생성하고 있습니다...");
        const testRes = await fetch("/api/test-guest-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            guest_email: email,
            product_slug: product.backendSlug,
            input: inputPayload,
            partner_input: partnerPayload,
          }),
        });
        const testJson = await testRes.json().catch(() => null);
        if (!testRes.ok || !testJson?.ok) {
          throw new Error(
            (testJson?.error || "테스트 주문 생성 실패") +
              (testJson?.detail ? ` : ${testJson.detail}` : "")
          );
        }
        const tok = testJson.guest_token || "";
        if (tok) {
          window.location.href = `/guest-report.html?token=${encodeURIComponent(tok)}`;
          return;
        }
        throw new Error("테스트 주문 토큰을 받지 못했습니다.");
      }

      // Real PortOne V1 Payment Flow (identical to saju.html!)
      stage = "module_load";
      setPayStatus("결제 모듈을 불러오는 중...");
      await ensurePortOneLoaded();
      if (!window.IMP?.request_pay) {
        throw new Error("결제 모듈을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.");
      }

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

      const attribution = getMetaAttribution();
      stage = "prepare";
      setPayStatus("결제 주문을 준비하는 중...");
      const prepRes = await fetch("/api/payment/prepare", {
        method: "POST",
        headers,
        body: JSON.stringify({
          guest_email: isGuest ? email : null,
          product_slug: product.backendSlug,
          storefront_slug: product.slug,
          coupon_code: appliedCoupon?.code || "",
          birth_profile_id: selfProfileId || null,
          partner_profile_id: product.requiresPartner ? partnerProfileId || null : null,
          partner_input: partnerPayload,
          input: inputPayload,
          attribution,
        }),
      });
      const prep = await prepRes.json().catch(() => null);
      if (!prepRes.ok || !prep?.ok) {
        throw new Error(
          (prep?.error || "결제 주문 생성 실패") + (prep?.detail ? ` : ${prep.detail}` : "")
        );
      }

      writePendingPayment({
        order_id: prep.order_id,
        merchant_uid: prep.merchant_uid,
        guest_token: prep.guest_token,
        created_at: new Date().toISOString(),
      });
      setPendingExists(true);

      stage = "pay_window";
      setPayStatus("카드 결제창을 여는 중...");
      trackMetaEvent(
        "InitiateCheckout",
        {
          content_name: product.title,
          content_ids: [product.slug],
          content_type: "product",
          value: Number(prep.amount_krw || product.price || 0),
          currency: "KRW",
          num_items: 1,
        },
        `ic_${prep.order_id}`
      );
      window.IMP.init(prep.portone.imp_code);

      const payRsp = await new Promise<{ imp_uid?: string }>((resolve, reject) => {
        window.IMP!.request_pay(
          {
            channelKey: prep.portone.channel_key,
            pay_method: "card",
            merchant_uid: prep.merchant_uid,
            name: prep.product.name,
            amount: Number(prep.amount_krw),
            buyer_email: isGuest ? email : user?.email || "",
            m_redirect_url: `${window.location.origin}/payment-return.html`,
          },
          (rsp) => {
            if (rsp?.success) resolve(rsp);
            else reject(new Error(rsp?.error_msg || "결제가 취소되었거나 완료되지 않았습니다."));
          }
        );
      });

      stage = "pay_no_uid";
      if (!payRsp?.imp_uid) {
        throw new Error("결제번호(imp_uid)를 받지 못했습니다.");
      }

      writePendingPayment({
        order_id: prep.order_id,
        merchant_uid: prep.merchant_uid,
        guest_token: prep.guest_token,
        imp_uid: payRsp.imp_uid,
        approved: true,
        created_at: new Date().toISOString(),
      });

      stage = "complete";
      setPayStatus("결제 승인 확인 및 리포트 생성을 시작합니다...");
      const compRes = await fetch("/api/payment/complete", {
        method: "POST",
        headers,
        body: JSON.stringify({
          order_id: prep.order_id,
          merchant_uid: prep.merchant_uid,
          imp_uid: payRsp.imp_uid,
          guest_token: prep.guest_token,
        }),
      });
      const comp = await compRes.json().catch(() => null);
      if (!compRes.ok || !comp?.ok) {
        throw new Error(
          (comp?.error || "결제 확인 실패") + (comp?.detail ? ` : ${comp.detail}` : "")
        );
      }

      writePendingPayment(null);
      setPendingExists(false);
      trackMetaEvent(
        "Purchase",
        {
          content_name: product.title,
          content_ids: [product.slug],
          content_type: "product",
          value: Number(prep.amount_krw || product.price || 0),
          currency: "KRW",
          order_id: prep.order_id,
        },
        prep.order_id
      );
      window.location.href = `/guest-report.html?token=${encodeURIComponent(
        comp.guest_token || prep.guest_token
      )}`;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setPayStatus(msg);
      reportCheckoutFail(stage, msg);
    } finally {
      setPaying(false);
    }
  };

  const formatUsefulGod = (calc: SajuCalcPayload): string => {
    const u = calc.useful_god_candidates;
    const raw = u?.primary ?? u?.eokbu ?? u?.johu ?? calc.ohaeng_weakest;
    if (Array.isArray(raw)) return raw.filter(Boolean).join("·") || calc.ohaeng_weakest;
    if (typeof raw === "string" && raw.trim()) return raw.trim();
    return calc.ohaeng_weakest || "-";
  };

  const finalPrice = appliedCoupon ? appliedCoupon.amount_krw : product.price;
  const ilganMeta = previewCalc ? ILGAN_TAGS[previewCalc.ilgan] || ILGAN_TAGS["갑"] : null;
  const loveFocused =
    Boolean(product.isAdult) ||
    product.requiresPartner ||
    product.slug === "love-destiny" ||
    product.slug === "marriage-book";
  const teaserKeywords = ilganMeta ? (loveFocused ? ilganMeta.loveTags : ilganMeta.stickerTags) : [];

  return (
    <div>
      {/* Birth Input Form */}
      <form onSubmit={handleAnalyze} className="sl-form-box">
        <PersonInputGroup
          title={product.requiresPartner ? "내 사주정보 입력하기 (본인)" : "내 사주정보 입력하기"}
          value={person}
          onChange={setPerson}
          profiles={profiles}
          selectedProfileId={selfProfileId}
          onPickProfile={(pf) => applyProfileToForm(pf, setPerson, setSelfProfileId, "여")}
        />

        {product.requiresPartner && (
          <>
            <div style={{ height: 1, background: "rgba(255,255,255,0.1)" }} />
            <PersonInputGroup
              title="상대방 사주정보 입력하기"
              value={partner}
              onChange={setPartner}
              profiles={profiles}
              selectedProfileId={partnerProfileId}
              onPickProfile={(pf) => applyProfileToForm(pf, setPartner, setPartnerProfileId, "남")}
            />
          </>
        )}

        <div style={{ height: 1, background: "rgba(255,255,255,0.1)" }} />

        {/* Question & Category (user's signature feature from saju.html!) */}
        <div className="sl-field">
          <label className="sl-label">가장 궁금한 분야</label>
          <select
            className="sl-select"
            value={qcat}
            onChange={(e) => setQcat(e.target.value)}
          >
            {QCAT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="sl-field">
          <label className="sl-label">질문 하나 (리포트 최종 결론에 직접 답변됩니다)</label>
          <textarea
            className="sl-textarea"
            rows={2}
            placeholder={product.defaultQuestionHint}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </div>

        {errorMsg && (
          <div
            style={{
              padding: "12px 14px",
              borderRadius: 10,
              background: "rgba(239, 68, 68, 0.14)",
              border: "1px solid rgba(239, 68, 68, 0.35)",
              color: "#fca5a5",
              fontSize: 13.5,
              fontWeight: 600,
            }}
          >
            {errorMsg}
          </div>
        )}

        <button type="submit" disabled={analyzing} className="sl-primary-btn">
          {analyzing
            ? "정밀 만세력 계산 중..."
            : product.isFree
              ? product.ctaText
              : "내 사주 원국 먼저 무료 확인하기"}
        </button>
      </form>

      {/* Instant Manse Preview + Free Result OR Paid PortOne Checkout */}
      {previewCalc && (
        <div
          ref={resultRef}
          style={{
            padding: "8px 20px 36px",
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          {/* 유료 상품: 큰 비주얼 + 한눈 결과 카드 + 리포트 본문 맛보기(흐림) */}
          {!product.isFree && (
            <PaidPreviewTeaser
              product={product}
              calc={previewCalc}
              partnerCalc={partnerCalc}
              keywords={teaserKeywords}
              toc={toc}
            />
          )}

          {/* 무료 상품은 기존처럼 원국표를 먼저 보여준다 */}
          {product.isFree && (
            <>
              <MansePreviewCard calc={previewCalc} title="내 정밀 만세력 사주 원국표" />
              {partnerCalc && (
                <MansePreviewCard calc={partnerCalc} title="상대방(B) 정밀 만세력 원국표" />
              )}
            </>
          )}

          {/* 19+ Adult Chemistry Free Teaser (when product.isAdult) */}
          {product.isAdult && previewCalc && (
            <div
              style={{
                borderRadius: 18,
                background: "linear-gradient(155deg, #2b0f1b 0%, #190d14 60%, #141118 100%)",
                border: "1px solid rgba(244, 63, 94, 0.4)",
                padding: 20,
                display: "flex",
                flexDirection: "column",
                gap: 14,
              }}
            >
              {(() => {
                const aGan = previewCalc.saju.day.gan;
                const aJi = previewCalc.saju.day.ji;
                const bGan = partnerCalc?.saju.day.gan || "";
                const bJi = partnerCalc?.saju.day.ji || "";
                const fireA = previewCalc.ohaeng_distribution?.["화"] ?? 0;
                const waterA = previewCalc.ohaeng_distribution?.["수"] ?? 0;
                const fireB = partnerCalc?.ohaeng_distribution?.["화"] ?? 0;
                const waterB = partnerCalc?.ohaeng_distribution?.["수"] ?? 0;
                const seed =
                  (aGan.charCodeAt(0) + aJi.charCodeAt(0) + (bGan ? bGan.charCodeAt(0) : 7) + (bJi ? bJi.charCodeAt(0) : 13)) %
                  19;
                const score = Math.min(98, 79 + seed);
                const heatLabel =
                  fireA + fireB >= 4
                    ? "불꽃 직진형 · 강렬한 스킨십 텐션"
                    : waterA + waterB >= 4
                      ? "깊은 몰입형 · 은밀하고 끈적한 감정 교감"
                      : "완급 조절형 · 설렘과 여운이 오래 남는 케미";
                const leadStyle =
                  previewCalc.ilgan_strength.includes("강")
                    ? "분위기를 먼저 이끌 때 상대가 무장해제되는 주도형"
                    : "상대의 리드에 섬세하게 반응하며 깊은 여운을 남기는 몰입형";
                const keywordList = [
                  `${aGan}${aJi}일주 본능`,
                  bGan ? `${bGan}${bJi}일주 케미` : `최다 오행 ${previewCalc.ohaeng_strongest}`,
                  fireA + fireB >= waterA + waterB ? "뜨거운 화(火) 끌림" : "깊은 수(水) 교감",
                  "밤의 주도권 분석 포함",
                ];
                return (
                  <>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <span
                        style={{
                          padding: "3px 9px",
                          borderRadius: 999,
                          background: "#dc2626",
                          color: "#fff",
                          fontSize: 11,
                          fontWeight: 800,
                        }}
                      >
                        19+ 속궁합 · 본능 케미 미리보기
                      </span>
                      <span style={{ fontSize: 18, fontWeight: 900, color: "#fda4af" }}>
                        끌림 지수 {score}점
                      </span>
                    </div>

                    <div style={{ fontSize: 16, fontWeight: 800, color: "#fff1f2", lineHeight: 1.45 }}>
                      {heatLabel}
                    </div>

                    <p style={{ margin: 0, fontSize: 13.5, color: "#f5d0d8", lineHeight: 1.7 }}>
                      <strong>
                        {aGan}
                        {aJi}일주
                      </strong>
                      {bGan ? (
                        <>
                          와 상대방{" "}
                          <strong>
                            {bGan}
                            {bJi}일주
                          </strong>
                          의 교차 원국에서는{" "}
                        </>
                      ) : (
                        <> 원국에서는 </>
                      )}
                      {leadStyle} 흐름이 강하게 읽힙니다. 정식 50섹션 심층 리포트에서는 두 사람의{" "}
                      <strong>속궁합 온도 차·스킨십 취향·질투 트리거·다시 설레게 만드는 은밀한 대화 스크립트</strong>
                      까지 상세히 풀어드립니다.
                    </p>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {keywordList.map((kw) => (
                        <span
                          key={kw}
                          style={{
                            padding: "5px 10px",
                            borderRadius: 999,
                            background: "rgba(244, 63, 94, 0.16)",
                            border: "1px solid rgba(253, 164, 175, 0.3)",
                            color: "#fecdd3",
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        >
                          #{kw}
                        </span>
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {/* 유료 상품: 한자 원국표는 접어 둔다 */}
          {!product.isFree && (
            <details
              style={{
                borderRadius: 14,
                background: "#141417",
                border: "1px solid rgba(255,255,255,0.12)",
                overflow: "hidden",
              }}
            >
              <summary
                style={{
                  padding: "13px 16px",
                  fontSize: 14,
                  fontWeight: 700,
                  color: "#e4e4e7",
                  cursor: "pointer",
                }}
              >
                📜 내 정밀 만세력 원국표 자세히 보기
                <span style={{ fontSize: 12, color: "#a1a1aa", fontWeight: 500 }}> (지역시 보정)</span>
              </summary>
              <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "0 10px 12px" }}>
                <MansePreviewCard
                  calc={previewCalc}
                  title={product.requiresPartner ? "본인(A) 정밀 만세력 원국표" : "내 정밀 만세력 사주 원국표"}
                />
                {partnerCalc && (
                  <MansePreviewCard calc={partnerCalc} title="상대방(B) 정밀 만세력 원국표" />
                )}
              </div>
            </details>
          )}

          {/* 결제 직전: 실제 PDF 페이지 + 목차 요약 */}
          {!product.isFree && product.backendSlug && <ReportPagesPeek product={product} toc={toc} />}

          {/* Free Experience Cards */}
          {product.isFree && ilganMeta && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {product.slug === "free-sticker" && (
                <div
                  style={{
                    borderRadius: 18,
                    background: "#f7f4ec",
                    color: "#1e293b",
                    padding: 22,
                    border: "3px solid #d9cbb0",
                  }}
                >
                  <div style={{ textAlign: "center", marginBottom: 16 }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: "#b45309" }}>
                      나의사주 × 일주 성격 스티커
                    </div>
                    <h3
                      style={{
                        margin: "6px 0 4px",
                        fontSize: 26,
                        fontFamily: "AliceDigitalLearning, Pretendard, sans-serif",
                      }}
                    >
                      {previewCalc.saju.day.gan}
                      {previewCalc.saju.day.ji}일주 스티커
                    </h3>
                    <div style={{ fontSize: 13, color: "#64748b" }}>
                      {previewCalc.ilgan_strength} · 최다 오행 {previewCalc.ohaeng_strongest}
                    </div>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
                    {ilganMeta.stickerTags.map((t, idx) => {
                      const bgs = ["#e9dfc8", "#d9c5be", "#1e3a5f", "#8cc9b7", "#ffffff", "#2d4a6a"];
                      const fgs = ["#1e293b", "#1e293b", "#ffffff", "#0f2922", "#1e293b", "#ffffff"];
                      return (
                        <span
                          key={t}
                          style={{
                            padding: "8px 14px",
                            borderRadius: 999,
                            background: bgs[idx % bgs.length],
                            color: fgs[idx % fgs.length],
                            fontSize: 13.5,
                            fontWeight: 800,
                            fontFamily: "OneStoreMobileGothicBody, Pretendard, sans-serif",
                          }}
                        >
                          {t}
                        </span>
                      );
                    })}
                  </div>
                  <div
                    style={{
                      marginTop: 16,
                      padding: "12px 14px",
                      borderRadius: 12,
                      background: "rgba(255,255,255,0.72)",
                      fontSize: 13.5,
                      lineHeight: 1.65,
                      color: "#334155",
                      textAlign: "center",
                    }}
                  >
                    <strong style={{ color: "#92400e" }}>반전 매력 포인트:</strong> {ilganMeta.reverseCharm}
                  </div>
                </div>
              )}

              {product.slug === "free-charm" && (
                <div
                  style={{
                    borderRadius: 18,
                    background: "#fefbe8",
                    color: "#1c2a1f",
                    padding: 24,
                    border: "3px solid #eab308",
                    textAlign: "center",
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 800, color: "#854d0e" }}>
                    나의사주 × 2027 맞춤 개운 부적 카드
                  </div>
                  <div style={{ fontSize: 48, margin: "12px 0 6px" }}>{ilganMeta.charmEmoji}</div>
                  <h3
                    style={{
                      margin: "0 0 10px",
                      fontSize: 22,
                      fontFamily: "AliceDigitalLearning, Pretendard, sans-serif",
                    }}
                  >
                    {previewCalc.saju.day.gan}
                    {previewCalc.saju.day.ji}일주 · {ilganMeta.charmName}
                  </h3>
                  <p style={{ margin: "0 0 14px", fontSize: 14, lineHeight: 1.75, color: "#334155" }}>
                    {ilganMeta.charmDesc}
                  </p>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 8,
                      textAlign: "left",
                      fontSize: 12.5,
                    }}
                  >
                    <div style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(234,179,8,0.14)" }}>
                      <div style={{ fontWeight: 800, color: "#854d0e" }}>보완 오행 · 행운 컬러</div>
                      <div style={{ marginTop: 3, color: "#1e293b", fontWeight: 700 }}>
                        {formatUsefulGod(previewCalc)} 기운 · {ilganMeta.luckyColor}
                      </div>
                    </div>
                    <div style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(234,179,8,0.14)" }}>
                      <div style={{ fontWeight: 800, color: "#854d0e" }}>오늘의 개운 습관</div>
                      <div style={{ marginTop: 3, color: "#1e293b", lineHeight: 1.45 }}>
                        {ilganMeta.luckyRitual}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {product.slug === "free-love" && (
                <div
                  style={{
                    borderRadius: 18,
                    background: "linear-gradient(135deg, #fff1f2, #fce7f3)",
                    color: "#1e293b",
                    padding: 22,
                    border: "2px solid #fda4af",
                  }}
                >
                  <div style={{ textAlign: "center", marginBottom: 14 }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: "#e11d48" }}>
                      나의사주 × 일주별 연애 사고력
                    </div>
                    <h3
                      style={{
                        margin: "6px 0 0",
                        fontSize: 22,
                        fontFamily: "AliceDigitalLearning, Pretendard, sans-serif",
                      }}
                    >
                      {previewCalc.saju.day.gan}
                      {previewCalc.saju.day.ji}일주 연애 본능 카드
                    </h3>
                  </div>
                  <p style={{ fontSize: 14, lineHeight: 1.75, margin: "0 0 14px" }}>
                    {ilganMeta.loveQuote}
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
                    {ilganMeta.loveTags.map((t) => (
                      <span
                        key={t}
                        style={{
                          padding: "5px 10px",
                          borderRadius: 8,
                          background: "rgba(255,255,255,0.88)",
                          fontSize: 12.5,
                          fontWeight: 700,
                          color: "#be123c",
                        }}
                      >
                        ♥ {t}
                      </span>
                    ))}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      padding: "12px 14px",
                      borderRadius: 12,
                      background: "rgba(255,255,255,0.78)",
                      fontSize: 13,
                      lineHeight: 1.6,
                    }}
                  >
                    <div>
                      <strong style={{ color: "#e11d48" }}>💘 심쿵 포인트:</strong> {ilganMeta.loveTrigger}
                    </div>
                    <div>
                      <strong style={{ color: "#9f1239" }}>⚠️ 연애 지뢰:</strong> {ilganMeta.loveRedFlag}
                    </div>
                    <div>
                      <strong style={{ color: "#be123c" }}>✨ 찰떡 궁합:</strong> {ilganMeta.bestMatch}
                    </div>
                  </div>
                </div>
              )}

              {/* Tailored Upsell per free product (zero duplicate boilerplate!) */}
              <div
                style={{
                  borderRadius: 16,
                  padding: 18,
                  background: "rgba(232, 185, 20, 0.1)",
                  border: "1px solid rgba(232, 185, 20, 0.35)",
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 800, color: "#f6d45f", marginBottom: 6 }}>
                  {product.slug === "free-love"
                    ? "🔥 두 사람의 속궁합 · 본능 케미까지 더 깊게 보기"
                    : product.slug === "free-charm"
                      ? "📅 2027년 12개월 월별 기회·주의 타이밍까지 보기"
                      : "✨ 50섹션 심층 원국·대운·재물 리포트로 이어보기"}
                </div>
                <p style={{ margin: "0 0 14px", fontSize: 13.5, lineHeight: 1.7, color: "#e4e4e7" }}>
                  {product.slug === "free-love"
                    ? `내 연애 성향을 알았다면, 이제 관심 있는 상대와의 일지·도화·스킨십 온도까지 교차해 볼 차례입니다.`
                    : product.slug === "free-charm"
                      ? `부적으로 기운을 열었다면, 2027년 1월부터 12월까지 언제 치고 나가고 언제 방어할지 월별 로드맵으로 확인해 보세요.`
                      : `지금 본 성격 스티커는 시작일 뿐입니다. 향후 10년 대운과 재물·커리어·관계 실행 전략까지 한 권의 PDF로 받아보세요.`}
                </p>
                <Link
                  href={
                    product.slug === "free-love"
                      ? "/p/adult-19-saju"
                      : product.slug === "free-charm"
                        ? "/p/new-year"
                        : "/p/life-report"
                  }
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    height: 46,
                    borderRadius: 10,
                    background: product.slug === "free-love" ? "#e11d48" : "#e8b914",
                    color: product.slug === "free-love" ? "#ffffff" : "#171100",
                    fontWeight: 800,
                    fontSize: 15,
                    textDecoration: "none",
                  }}
                >
                  {product.slug === "free-love"
                    ? "19금 사주 · 은밀한 속궁합 보러가기 →"
                    : product.slug === "free-charm"
                      ? "2027 정미년 신년 운세 PDF 보러가기 →"
                      : "심층 종합 인생 리포트 PDF 보러가기 →"}
                </Link>
              </div>
            </div>
          )}

          {/* Paid Real PortOne V1 Checkout Section */}
          {!product.isFree && product.backendSlug && (
            <div
              style={{
                borderRadius: 18,
                background: "#222222",
                padding: 20,
                border: "1px solid rgba(255,255,255,0.1)",
                display: "flex",
                flexDirection: "column",
                gap: 18,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#65f0f0" }}>
                  결제 즉시 나의사주 심층 리포트 자동 생성 · PDF 제공
                </div>
                <h3 style={{ margin: "6px 0 4px", fontSize: 20, fontWeight: 800 }}>
                  {product.title} 결제하기
                </h3>
                <p style={{ margin: 0, fontSize: 13, color: "#a1a1aa" }}>
                  {product.reportPagesLabel} · 결제 완료 시 MY REPORT 웹 열람 및 PDF 다운로드 화면으로
                  바로 이동합니다.
                </p>
              </div>

              {/* Selected Product Card */}
              <div className="sl-pay-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong style={{ fontSize: 16 }}>{product.shortTitle}</strong>
                  {product.discountRate && (
                    <span
                      style={{
                        background: "#23616b",
                        color: "#fff",
                        fontSize: 12,
                        fontWeight: 700,
                        padding: "3px 9px",
                        borderRadius: 999,
                      }}
                    >
                      -{product.discountRate}%
                    </span>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 6 }}>
                  <span style={{ fontSize: 22, fontWeight: 800, color: "#78edff" }}>
                    {finalPrice.toLocaleString("ko-KR")}원
                  </span>
                  <span
                    style={{ fontSize: 13, color: "#a1a1aa", textDecoration: "line-through" }}
                  >
                    {product.originalPrice.toLocaleString("ko-KR")}원
                  </span>
                </div>
              </div>

              {/* Guest Email or Logged-in Badge */}
              {user ? (
                <div
                  style={{
                    padding: "11px 14px",
                    borderRadius: 10,
                    background: "rgba(101, 240, 240, 0.08)",
                    border: "1px solid rgba(101, 240, 240, 0.25)",
                    fontSize: 13,
                  }}
                >
                  로그인 회원으로 구매: <strong>{user.email}</strong> (MY REPORT에 자동 저장)
                </div>
              ) : (
                <div className="sl-field">
                  <div className="sl-label-row">
                    <label className="sl-label">리포트 받을 이메일 (비회원 구매)</label>
                    <Link
                      href={`/login?next=/p/${product.slug}`}
                      style={{ fontSize: 12, color: "#65f0f0", textDecoration: "underline" }}
                    >
                      회원 로그인
                    </Link>
                  </div>
                  <input
                    type="email"
                    className="sl-input"
                    placeholder="example@email.com"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                  />
                </div>
              )}

              {/* Real Coupon Box (/api/payment/quote) — 접어 두고 필요할 때만 연다 */}
              {!couponOpen && !appliedCoupon ? (
                <button
                  type="button"
                  onClick={() => setCouponOpen(true)}
                  style={{
                    alignSelf: "flex-start",
                    padding: 0,
                    border: 0,
                    background: "none",
                    color: "#a1a1aa",
                    fontSize: 13,
                    textDecoration: "underline",
                    cursor: "pointer",
                  }}
                >
                  쿠폰이 있으신가요?
                </button>
              ) : (
              <div className="sl-field">
                <label className="sl-label">할인 쿠폰 (선택)</label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type="text"
                    className="sl-input"
                    placeholder="쿠폰 코드 입력"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    style={{
                      padding: "0 16px",
                      borderRadius: 8,
                      border: "1px solid rgba(255,255,255,0.22)",
                      background: "#27272a",
                      color: "#fafafa",
                      fontWeight: 700,
                      fontSize: 14,
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
                    적용
                  </button>
                </div>
                {couponNote && (
                  <div style={{ fontSize: 12.5, color: appliedCoupon ? "#65f0f0" : "#fca5a5" }}>
                    {couponNote}
                  </div>
                )}
              </div>
              )}

              {/* Price Summary */}
              <div
                style={{
                  borderTop: "1px solid rgba(255,255,255,0.12)",
                  paddingTop: 14,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 15, color: "#e4e4e7" }}>최종 결제금액</span>
                <strong style={{ fontSize: 22, color: "#ffffff" }}>
                  {finalPrice.toLocaleString("ko-KR")}원
                </strong>
              </div>

              {payStatus && (
                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 10,
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.14)",
                    fontSize: 13,
                    color: "#f6d45f",
                    lineHeight: 1.5,
                  }}
                >
                  {payStatus}
                </div>
              )}

              <button
                type="button"
                disabled={paying}
                onClick={handleCheckoutClick}
                className="sl-pay-btn"
              >
                {paying
                  ? "결제 처리 중..."
                  : `${finalPrice.toLocaleString("ko-KR")}원 결제하고 리포트 받기`}
              </button>

              {pendingExists && (
                <button
                  type="button"
                  disabled={paying}
                  onClick={handleRecoverPayment}
                  style={{
                    width: "100%",
                    height: 44,
                    borderRadius: 10,
                    border: "1px solid #f6d45f",
                    background: "rgba(246, 212, 95, 0.12)",
                    color: "#f6d45f",
                    fontWeight: 700,
                    fontSize: 13.5,
                    cursor: "pointer",
                  }}
                >
                  이전 결제 승인 내역 확인하기 (중복결제 방지)
                </button>
              )}

              <div style={{ fontSize: 11.5, color: "#9ca3af", textAlign: "center", lineHeight: 1.6 }}>
                결제 완료 즉시 다듬어진 나의사주 정식 리포트 생성이 시작되며, 완성 후 웹 열람 및 PDF
                저장 링크를 제공합니다.{" "}
                <a href="/refund.html" style={{ textDecoration: "underline", color: "#d4d4d8" }}>
                  환불 정책
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
