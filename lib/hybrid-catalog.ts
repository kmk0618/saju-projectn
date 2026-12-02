export type BackendProductSlug =
  | "life-report"
  | "child-report"
  | "couple-compatibility"
  | "new-year";

export interface HybridBanner {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  linkUrl: string;
  image: string;
  priceText: string;
  oldPriceText?: string;
}

export interface HybridCategory {
  slug: string;
  name: string;
  iconUrl: string;
  productSlugs: string[];
}

export interface HybridProduct {
  slug: string;
  title: string;
  shortTitle: string;
  tagline: string;
  description: string;
  thumbnail: string;
  landingImages: string[];
  rating: number | null;
  discountRate: number | null;
  price: number;
  originalPrice: number;
  isFree: boolean;
  isCore?: boolean;
  isAdult?: boolean;
  requiresPartner: boolean;
  backendSlug?: BackendProductSlug;
  defaultQcat: string;
  defaultQuestionHint: string;
  sampleUrl?: string;
  reportPagesLabel: string;
  highlights: string[];
  ctaText: string;
}

export interface HybridSection {
  title: string;
  subtitle?: string;
  productSlugs: string[];
}

export const REGIONS = [
  { name: "서울", lon: 126.98 },
  { name: "인천", lon: 126.71 },
  { name: "경기(수원)", lon: 127.03 },
  { name: "경기(화성·동탄)", lon: 127.07 },
  { name: "부산", lon: 129.08 },
  { name: "대구", lon: 128.6 },
  { name: "광주", lon: 126.85 },
  { name: "대전", lon: 127.39 },
  { name: "울산", lon: 129.31 },
  { name: "제주", lon: 126.53 },
] as const;

export const QCAT_OPTIONS = [
  "재물·사업",
  "직업·이직",
  "연애·결혼",
  "인간관계",
  "자녀·교육",
  "올해 흐름",
  "기타",
] as const;

export const HYBRID_BANNERS: HybridBanner[] = [
  {
    id: "banner-life",
    title: "종합 인생 리포트",
    subtitle: "원국·대운·재물·연애·향후 10년 심층 분석 PDF",
    badge: "런칭특가 68% OFF",
    linkUrl: "/p/life-report",
    image: "/ui/custom/life-master.jpg",
    priceText: "19,000원",
    oldPriceText: "59,000원",
  },
  {
    id: "banner-adult-19",
    title: "19금 사주 · 은밀한 속궁합 & 본능 풀이",
    subtitle: "도화·홍염·일지로 읽는 두 사람의 치명적 스킨십과 밤의 케미",
    badge: "19+ 성인 인기 · 63% OFF",
    linkUrl: "/p/adult-19-saju",
    image: "/ui/custom/adult-19-crimson.jpg",
    priceText: "29,000원",
    oldPriceText: "79,000원",
  },
  {
    id: "banner-couple",
    title: "커플·부부 궁합 리포트 (50섹션 심층본)",
    subtitle: "두 사람의 끌림·갈등 루프·대화 스크립트까지",
    badge: "2인 심층 63% OFF",
    linkUrl: "/p/couple-compatibility",
    image: "/ui/custom/couple-moon.jpg",
    priceText: "29,000원",
    oldPriceText: "79,000원",
  },
  {
    id: "banner-child",
    title: "우리 아이 자녀 사주 리포트",
    subtitle: "기질·공부법·칭찬/훈육 말 스크립트 50섹션",
    badge: "양육가이드 68% OFF",
    linkUrl: "/p/child-report",
    image: "/ui/custom/child-warm.jpg",
    priceText: "19,000원",
    oldPriceText: "59,000원",
  },
  {
    id: "banner-newyear",
    title: "2027 정미년 신년 운세 리포트",
    subtitle: "12개월 월별 흐름 · 기회와 방어 타이밍 총정리",
    badge: "얼리버드 75% OFF",
    linkUrl: "/p/new-year",
    image: "/ui/custom/newyear-2027.jpg",
    priceText: "9,900원",
    oldPriceText: "39,000원",
  },
  {
    id: "banner-reunion",
    title: "이별·재회 & 속마음 궁합 리포트",
    subtitle: "우리가 부딪힌 진짜 이유와 관계 복구 전략",
    badge: "2인 궁합 63% OFF",
    linkUrl: "/p/reunion-match",
    image: "/ui/custom/reunion-mist.jpg",
    priceText: "29,000원",
    oldPriceText: "79,000원",
  },
];

export const HYBRID_CATEGORIES: HybridCategory[] = [
  {
    slug: "trending",
    name: "인기최고",
    iconUrl: "/ui/cdn/tag/95ce8d56-687f-4335-a332-81386ca0029e/1767359203157.png",
    productSlugs: [
      "life-report",
      "adult-19-saju",
      "couple-compatibility",
      "child-report",
      "new-year",
      "love-destiny",
      "wealth-peak",
    ],
  },
  {
    slug: "life",
    name: "종합인생",
    iconUrl: "/ui/cdn/tag/0762658a-cc75-46c1-bdae-c6e464649cf6/1767359060121.png",
    productSlugs: ["life-report", "wealth-peak", "career-timing"],
  },
  {
    slug: "love",
    name: "연애·솔로",
    iconUrl: "/ui/cdn/tag/9500af1c-26ff-45ed-9ef0-d9bb65e8a2a4/1767359293755.png",
    productSlugs: ["adult-19-saju", "love-destiny", "marriage-book", "free-love"],
  },
  {
    slug: "couple",
    name: "궁합·결혼",
    iconUrl: "/ui/cdn/tag/e326acb7-c17f-4013-8fce-898403434f87/1767359259007.png",
    productSlugs: ["couple-compatibility", "adult-19-saju", "reunion-match", "marriage-book"],
  },
  {
    slug: "money",
    name: "재물·사업",
    iconUrl: "/ui/cdn/tag/617f799b-c449-448c-9814-c4ec9f9e43af/1767359559025.png",
    productSlugs: ["wealth-peak", "career-timing", "life-report"],
  },
  {
    slug: "child",
    name: "자녀·양육",
    iconUrl: "/ui/cdn/tag/e5d1ddbf-91ac-4a1f-ae82-e644dcb52dc5/1767359525709.png",
    productSlugs: ["child-report", "child-talent"],
  },
  {
    slug: "newyear",
    name: "2027 신년",
    iconUrl: "/ui/cdn/tag/547b0846-e524-42f4-b828-db9d4022a365/1767359498124.png",
    productSlugs: ["new-year", "newyear-money", "free-charm"],
  },
  {
    slug: "free",
    name: "무료운세",
    iconUrl: "/ui/cdn/tag/1758ce1d-a2ac-4dba-85c4-7b4b49c144c8/1767359614264.png",
    productSlugs: ["free-sticker", "free-charm", "free-love"],
  },
];

export const HYBRID_PRODUCTS: Record<string, HybridProduct> = {
  "life-report": {
    slug: "life-report",
    title: "종합 인생 리포트",
    shortTitle: "종합 인생 리포트",
    tagline: "나의사주 메인 · 성향·일·돈·관계·10년 대운 PDF",
    description:
      "지역시 보정 만세력 원국부터 신강·신약 7단계, 용신, 현재 대운·세운, 재물·직업·관계, 그리고 당신의 질문에 대한 맞춤형 실행 전략까지 한 권의 프리미엄 PDF 리포트로 완성합니다.",
    thumbnail: "/ui/custom/life-master.jpg",
    landingImages: [
      "/ui/custom/life-master.jpg",
      "/report-preview/page-01.png",
      "/report-preview/page-02.png",
    ],
    rating: 4.9,
    discountRate: 68,
    price: 19000,
    originalPrice: 59000,
    isFree: false,
    isCore: true,
    requiresPartner: false,
    backendSlug: "life-report",
    defaultQcat: "재물·사업",
    defaultQuestionHint: "예) 올해 사업을 더 키워도 될까요? 지금 이직 시기가 맞을까요?",
    sampleUrl: "/sample-life.html",
    reportPagesLabel: "심층 웹 열람 + PDF 다운로드",
    highlights: [
      "지역시 보정 정밀 만세력 원국 · 12운성 · 지장간 전체표",
      "7단계 신강/신약 · 억부·조후 용신 분석",
      "직업·재물·인간관계·향후 10년 대운 흐름 및 질문 맞춤 답변",
    ],
    ctaText: "종합 인생 리포트 받아보기",
  },
  "couple-compatibility": {
    slug: "couple-compatibility",
    title: "커플·부부 궁합 리포트 (50섹션 심층본)",
    shortTitle: "커플·부부 궁합",
    tagline: "2인 심층 분석 · 끌림·갈등 루프·대화 스크립트",
    description:
      "단순 점수가 아닌 두 사람의 사주 원국을 교차 분석해 A→B 상호작용 루프, 갈등이 커지는 패턴, 화해 프로토콜, 돈·가정 역할 분담, 상황별 실제 대화 스크립트까지 50개 섹션으로 풀어냅니다.",
    thumbnail: "/ui/custom/couple-moon.jpg",
    landingImages: [
      "/ui/custom/couple-moon.jpg",
      "/samples/couple/page-01.jpg",
    ],
    rating: 4.9,
    discountRate: 63,
    price: 29000,
    originalPrice: 79000,
    isFree: false,
    isCore: true,
    requiresPartner: true,
    backendSlug: "couple-compatibility",
    defaultQcat: "연애·결혼",
    defaultQuestionHint: "예) 우리가 자주 부딪히는 포인트와 오래 잘 지내는 방법이 궁금해요.",
    sampleUrl: "/sample-compatibility.html",
    reportPagesLabel: "3챕터 50섹션 심층 PDF",
    highlights: [
      "두 사람의 일간·일지·오행 교차 및 용신 보완 정밀 분석",
      "갈등 상황별 실제 대화 스크립트 & 피해야 할 말/좋은 말 표",
      "1개월·3개월·1년 관계 로드맵 & 돈·가정 운영 전략",
    ],
    ctaText: "커플·부부 궁합 리포트 보기",
  },
  "child-report": {
    slug: "child-report",
    title: "우리 아이 자녀 사주 리포트 (50섹션)",
    shortTitle: "자녀 사주 리포트",
    tagline: "부모 양육 가이드 · 공부법·칭찬·훈육 말 스크립트",
    description:
      "아이를 규정하거나 낙인찍지 않고, 타고난 기질·감정 예민도·학습 순서·집중 방식·진로 씨앗을 부모가 오늘 바로 실천할 수 있는 대화 스크립트와 양육 행동표로 번역한 50섹션 자녀 전문 리포트입니다.",
    thumbnail: "/ui/custom/child-warm.jpg",
    landingImages: [
      "/ui/custom/child-warm.jpg",
      "/samples/child/page-01.jpg",
    ],
    rating: 4.9,
    discountRate: 68,
    price: 19000,
    originalPrice: 59000,
    isFree: false,
    isCore: true,
    requiresPartner: false,
    backendSlug: "child-report",
    defaultQcat: "자녀·교육",
    defaultQuestionHint: "예) 우리 아이에게 맞는 공부 방식과 감정 다독이는 법이 궁금해요.",
    sampleUrl: "/sample-child.html",
    reportPagesLabel: "3챕터 50섹션 양육 PDF",
    highlights: [
      "아동발달 언어로 번역한 식상·인성·관성·재성·비겁 기질 지도",
      "아이에게 해주면 좋은 말 / 피해야 할 말 & 바꾼 표현 실전표",
      "아이 맞춤 학습 순서, 진로 씨앗, 1년 성장 로드맵",
    ],
    ctaText: "우리 아이 사주 리포트 보기",
  },
  "new-year": {
    slug: "new-year",
    title: "2027 정미년 신년 운세 리포트",
    shortTitle: "2027 신년 운세",
    tagline: "12개월 월별 흐름 · 기회 시기와 방어 전략",
    description:
      "2027년 한 해의 핵심 총평부터 1월~12월 월별 기운 변화, 일·돈·관계에서 기회가 열리는 달과 조심해야 할 달, 실행 체크리스트까지 24개 섹션으로 빠르게 짚어드립니다.",
    thumbnail: "/ui/custom/newyear-2027.jpg",
    landingImages: [
      "/ui/custom/newyear-2027.jpg",
      "/samples/new-year/page-01.jpg",
    ],
    rating: 5.0,
    discountRate: 75,
    price: 9900,
    originalPrice: 39000,
    isFree: false,
    isCore: true,
    requiresPartner: false,
    backendSlug: "new-year",
    defaultQcat: "올해 흐름",
    defaultQuestionHint: "예) 2027년에 가장 집중해야 할 분야와 조심할 시기가 궁금해요.",
    sampleUrl: "/sample-new-year.html",
    reportPagesLabel: "24섹션 12개월 운세 PDF",
    highlights: [
      "현재 대운과 2027년 세운의 교차 분석 & 한 문장 총평",
      "1월~12월 월별 일·돈·관계 흐름 타임라인",
      "가장 좋은 시기 / 조심할 시기 실행 체크리스트",
    ],
    ctaText: "2027 신년 운세 리포트 보기",
  },

  /* ===== 19+ 성인 전용 심층 사주 (2인 속궁합 · 본능 케미) ===== */
  "adult-19-saju": {
    slug: "adult-19-saju",
    title: "19금 사주 · 은밀한 속궁합 & 치명적 애정 본능",
    shortTitle: "19금 속궁합 사주",
    tagline: "19+ 성인 인기 · 도화·홍염·일지로 보는 두 사람의 밤의 케미",
    description:
      "겉으로 드러나지 않는 두 사람의 숨겨진 욕망, 스킨십 온도 차, 밤의 주도권, 상대가 무장해제되는 치명적 포인트와 오래 뜨겁게 유지하는 은밀한 대화법까지 50섹션 2인 심층 궁합 리포트로 풀어냅니다.",
    thumbnail: "/ui/custom/adult-19-crimson.jpg",
    landingImages: [
      "/ui/custom/adult-19-crimson.jpg",
      "/samples/couple/page-01.jpg",
    ],
    rating: 4.9,
    discountRate: 63,
    price: 29000,
    originalPrice: 79000,
    isFree: false,
    isAdult: true,
    requiresPartner: true,
    backendSlug: "couple-compatibility",
    defaultQcat: "연애·결혼",
    defaultQuestionHint:
      "예) 두 사람의 속궁합·스킨십 케미와 서로를 가장 설레게 하는 포인트, 오래 뜨겁게 유지하는 법이 궁금해요.",
    sampleUrl: "/sample-compatibility.html",
    reportPagesLabel: "19+ 2인 속궁합 50섹션 심층 PDF",
    highlights: [
      "두 사람의 일지 합충·도화·홍염·화수(火水) 균형으로 읽는 속궁합 온도",
      "상대가 마음을 열고 무장해제되는 스킨십·분위기·대화 포인트",
      "질투·권태기 루프를 깨고 다시 설레게 만드는 1·3·12개월 케미 전략",
    ],
    ctaText: "19금 속궁합 · 본능 케미 확인하기",
  },

  /* ===== 사주별관 스타일 확장 테마 7종 (실제 백엔드 파이프라인 자동 연결) ===== */
  "love-destiny": {
    slug: "love-destiny",
    title: "연애·운명의 상대 심층 사주풀이",
    shortTitle: "연애·운명의 상대 사주",
    tagline: "지금 뜨는 사주 · 내 연애 패턴과 평생 인연의 비밀",
    description:
      "타고난 연애 성향, 반복되는 연애 패턴의 원인, 나에게 잘 맞는 상대의 기질과 인연이 깊어지는 대운·세운 타이밍을 종합 인생 리포트 파이프라인으로 심층 분석합니다.",
    thumbnail: "/ui/custom/love-destiny.jpg",
    landingImages: ["/ui/custom/love-destiny.jpg"],
    rating: 4.8,
    discountRate: 68,
    price: 19000,
    originalPrice: 59000,
    isFree: false,
    requiresPartner: false,
    backendSlug: "life-report",
    defaultQcat: "연애·결혼",
    defaultQuestionHint: "예) 올해 좋은 연애 인연이 들어올 시기와 나에게 잘 맞는 상대 성향이 궁금해요.",
    sampleUrl: "/sample-life.html",
    reportPagesLabel: "연애 집중 맞춤 PDF",
    highlights: [
      "원국 배우자궁(일지)과 도화·합충 기반 연애 성향 정밀 분석",
      "나를 행복하게 해주는 인연 vs 피해야 할 관계 패턴",
      "향후 연애운·결혼운이 강하게 들어오는 핵심 시기",
    ],
    ctaText: "내 평생 인연 사주 확인하기",
  },
  "marriage-book": {
    slug: "marriage-book",
    title: "내 결혼의 모든 것을 알려줄 운명의 서",
    shortTitle: "결혼운·운명의 서",
    tagline: "결혼운 1위 · 타고난 배우자복과 결혼 타이밍",
    description:
      "내가 타고난 결혼운의 구조, 배우자 자리의 기운, 결혼 후 안정감이 커지는 상대 유형과 현실적인 결혼 타이밍을 맞춤 리포트로 분석합니다.",
    thumbnail: "/ui/custom/marriage-book.jpg",
    landingImages: ["/ui/custom/marriage-book.jpg"],
    rating: 4.9,
    discountRate: 68,
    price: 19000,
    originalPrice: 59000,
    isFree: false,
    requiresPartner: false,
    backendSlug: "life-report",
    defaultQcat: "연애·결혼",
    defaultQuestionHint: "예) 나의 결혼 시기와 결혼 후 가정·재물 흐름이 궁금합니다.",
    sampleUrl: "/sample-life.html",
    reportPagesLabel: "결혼 집중 맞춤 PDF",
    highlights: [
      "일지와 관성/재성으로 읽는 배우자복과 결혼 생활의 결",
      "결혼 결정 전 반드시 체크해야 할 상대방 기질 조건",
      "대운·세운에서 결혼운이 열리는 골든 타임",
    ],
    ctaText: "내 결혼 운명의 서 확인하기",
  },
  "reunion-match": {
    slug: "reunion-match",
    title: "이별·재회 & 속마음 2인 궁합 풀이",
    shortTitle: "이별·재회 궁합",
    tagline: "2인 관계 복구 · 갈등 원인부터 재회 전략까지",
    description:
      "두 사람이 왜 같은 지점에서 엇갈렸는지 원국 상호작용 루프로 짚어내고, 다시 이어질 가능성과 관계를 회복하기 위한 실제 대화 스크립트까지 50섹션 궁합 리포트로 제공합니다.",
    thumbnail: "/ui/custom/reunion-mist.jpg",
    landingImages: ["/ui/custom/reunion-mist.jpg"],
    rating: 4.9,
    discountRate: 63,
    price: 29000,
    originalPrice: 79000,
    isFree: false,
    requiresPartner: true,
    backendSlug: "couple-compatibility",
    defaultQcat: "연애·결혼",
    defaultQuestionHint: "예) 우리가 헤어진 근본 원인과 다시 잘 될 수 있는 대화·시기가 궁금해요.",
    sampleUrl: "/sample-compatibility.html",
    reportPagesLabel: "2인 재회·궁합 50섹션 PDF",
    highlights: [
      "A와 B의 감정 해석 차이 및 갈등 증폭 루프 정밀 진단",
      "상대방이 마음을 여는 대화법 & 절대 피해야 할 말",
      "두 사람의 세운·월운이 다시 맞물리는 관계 회복 시기",
    ],
    ctaText: "두 사람 재회 궁합 확인하기",
  },
  "wealth-peak": {
    slug: "wealth-peak",
    title: "타고난 재물맥점 · 부자 되는 사주풀이",
    shortTitle: "재물맥점·금전운 사주",
    tagline: "재물사주 인기 · 돈이 모이는 구조와 투자·사업운",
    description:
      "내 사주에 재물이 쌓이는 통로(월급·전문직·사업·투자), 돈이 새는 누수 패턴, 그리고 큰 재물운이 들어오는 대운 시기를 집중 분석합니다.",
    thumbnail: "/ui/custom/wealth-mentor.jpg",
    landingImages: ["/ui/custom/wealth-mentor.jpg"],
    rating: 4.8,
    discountRate: 68,
    price: 19000,
    originalPrice: 59000,
    isFree: false,
    requiresPartner: false,
    backendSlug: "life-report",
    defaultQcat: "재물·사업",
    defaultQuestionHint: "예) 나에게 맞는 돈 버는 방식과 재물운이 크게 트이는 시기가 궁금해요.",
    sampleUrl: "/sample-life.html",
    reportPagesLabel: "재물·사업 집중 맞춤 PDF",
    highlights: [
      "정재·편재·식상생재 구조로 본 나만의 수익 모델",
      "재물 누수를 막는 소비·투자 방어 원칙",
      "향후 10년 중 자산이 도약하는 핵심 대운·세운",
    ],
    ctaText: "내 재물맥점 리포트 보기",
  },
  "career-timing": {
    slug: "career-timing",
    title: "이직·사업·승진 대운 타이밍 해법서",
    shortTitle: "직업·이직 대운 해법서",
    tagline: "직장인·창업자 필독 · 커리어 전환 골든타임",
    description:
      "조직 안에서 빛나는 사주인지 독립·사업이 유리한 사주인지, 지금 이직·창업을 결단해도 좋은 흐름인지 대운과 세운을 교차해 명확한 기준을 드립니다.",
    thumbnail: "/ui/custom/career-timing.jpg",
    landingImages: ["/ui/custom/career-timing.jpg"],
    rating: 4.9,
    discountRate: 68,
    price: 19000,
    originalPrice: 59000,
    isFree: false,
    requiresPartner: false,
    backendSlug: "life-report",
    defaultQcat: "직업·이직",
    defaultQuestionHint: "예) 현재 직장을 유지할지, 이직이나 사이드 프로젝트를 시작할지 고민입니다.",
    sampleUrl: "/sample-life.html",
    reportPagesLabel: "커리어·이직 맞춤 PDF",
    highlights: [
      "관성·인성·식상 균형으로 보는 최적 직무 및 일하는 방식",
      "이직·독립을 밀어붙여야 할 때 vs 기반을 다져야 할 때",
      "커리어 상승과 귀인운이 들어오는 분기별 전략",
    ],
    ctaText: "커리어 대운 해법서 보기",
  },
  "child-talent": {
    slug: "child-talent",
    title: "우리 아이 공부법 · 진로 씨앗 해법서",
    shortTitle: "아이 공부·진로 해법서",
    tagline: "학부모 강력추천 · 집중 방식과 타고난 재능 지도",
    description:
      "아이가 지치지 않고 몰입하는 학습 순서, 산만해 보이는 진짜 이유, 타고난 표현력·탐구력의 진로 씨앗까지 자녀 사주 50섹션 파이프라인으로 정밀 분석합니다.",
    thumbnail: "/ui/custom/child-talent.jpg",
    landingImages: ["/ui/custom/child-talent.jpg"],
    rating: 4.9,
    discountRate: 68,
    price: 19000,
    originalPrice: 59000,
    isFree: false,
    requiresPartner: false,
    backendSlug: "child-report",
    defaultQcat: "자녀·교육",
    defaultQuestionHint: "예) 우리 아이가 흥미를 잃지 않고 재능을 키울 수 있는 공부·진로 방향이 궁금해요.",
    sampleUrl: "/sample-child.html",
    reportPagesLabel: "학습·진로 50섹션 PDF",
    highlights: [
      "인성·식상 구조에 맞춘 안정→이해→표현 학습 루틴",
      "또래 관계·자존감을 높여주는 상황별 칭찬 스크립트",
      "1개월·3개월·1년 아이 맞춤 성장 로드맵",
    ],
    ctaText: "아이 공부·진로 해법서 보기",
  },
  "newyear-money": {
    slug: "newyear-money",
    title: "2027년 재물·직장·인연 월별 대운 총람",
    shortTitle: "2027 월별 대운 총람",
    tagline: "2027 신년 특집 · 돈·일·인연 월별 액션 플랜",
    description:
      "2027년 12개월 동안 매달 들어오는 재물 기회, 직장 변화, 인간관계 주의 신호를 월별 타임라인과 실행 체크리스트로 한눈에 정리합니다.",
    thumbnail: "/ui/custom/newyear-money.jpg",
    landingImages: ["/ui/custom/newyear-money.jpg"],
    rating: 4.9,
    discountRate: 75,
    price: 9900,
    originalPrice: 39000,
    isFree: false,
    requiresPartner: false,
    backendSlug: "new-year",
    defaultQcat: "올해 흐름",
    defaultQuestionHint: "예) 2027년 월별 재물·이직 기회와 가장 조심해야 할 달이 궁금해요.",
    sampleUrl: "/sample-new-year.html",
    reportPagesLabel: "2027 월별 24섹션 PDF",
    highlights: [
      "2027년 들어오는 핵심 기회 vs 에너지 누수 구간 진단",
      "1월~12월 월별 실전 행동 가이드",
      "올해 꼭 해야 할 일 & 피해야 할 일 체크리스트",
    ],
    ctaText: "2027 월별 총람 확인하기",
  },

  /* ===== 무료 체험 3종 (즉시 정밀 만세력 계산 + 결과 카드) ===== */
  "free-sticker": {
    slug: "free-sticker",
    title: "나의사주 일주 라벨 성격 스티커",
    shortTitle: "일주 성격 스티커",
    tagline: "나의 숨겨진 성격과 원국을 일주 스티커로 확인해볼까요?",
    description:
      "출생정보만 입력하면 지역시 보정 정밀 만세력으로 내 사주 원국표, 신강/신약, 용신 방향, 그리고 나만의 일주 성격 라벨 스티커를 즉시 무료로 확인할 수 있습니다.",
    thumbnail: "/ui/custom/free-sticker.jpg",
    landingImages: ["/ui/custom/free-sticker.jpg"],
    rating: null,
    discountRate: null,
    price: 0,
    originalPrice: 0,
    isFree: true,
    requiresPartner: false,
    defaultQcat: "기타",
    defaultQuestionHint: "예) 내 성격의 강점과 지금 고민에 대한 한 줄 조언이 궁금해요.",
    reportPagesLabel: "즉시 무료 결과 + 만세력 원국표",
    highlights: [
      "정밀 만세력 4기둥 + 12운성 + 신강·신약 7단계 즉시 계산",
      "내 일주만의 6가지 성격 라벨 스티커 생성",
      "질문 맞춤 무료 한 줄 답변 제공",
    ],
    ctaText: "무료로 내 일주 스티커 확인하기",
  },
  "free-charm": {
    slug: "free-charm",
    title: "2027 행운 부적 사주 카드",
    shortTitle: "2027 행운 부적 카드",
    tagline: "내 사주에 부족한 오행을 채워주는 2027 맞춤 행운 부적!",
    description:
      "내 원국의 오행 분포와 용신 후보를 분석해 2027년 기운을 보완해 주는 나만의 행운 부적 카드와 개운 포인트를 무료로 발급해 드립니다.",
    thumbnail: "/ui/custom/free-charm.jpg",
    landingImages: ["/ui/custom/free-charm.jpg"],
    rating: null,
    discountRate: null,
    price: 0,
    originalPrice: 0,
    isFree: true,
    requiresPartner: false,
    defaultQcat: "올해 흐름",
    defaultQuestionHint: "예) 2027년 나에게 가장 필요한 행운 포인트가 궁금해요.",
    reportPagesLabel: "즉시 무료 부적 카드 발급",
    highlights: [
      "오행 균형 및 용신 후보 기반 맞춤 행운 부적 생성",
      "부족한 오행을 채우는 생활 개운 습관 안내",
      "현재 대운·세운 요약 무료 확인",
    ],
    ctaText: "무료로 행운 부적 받아보기",
  },
  "free-love": {
    slug: "free-love",
    title: "사주 일주별 연애 사고력 테스트",
    shortTitle: "일주별 연애 사고력",
    tagline: "사주 일주에 새겨진 나만의 독특한 연애 사고방식을 알아보자!",
    description:
      "일간과 일지의 조합으로 내가 사랑에 빠지는 포인트, 연애할 때의 속마음, 잘 맞는 연인 타입을 무료로 바로 확인해 보세요.",
    thumbnail: "/ui/custom/free-love.jpg",
    landingImages: ["/ui/custom/free-love.jpg"],
    rating: null,
    discountRate: null,
    price: 0,
    originalPrice: 0,
    isFree: true,
    requiresPartner: false,
    defaultQcat: "연애·결혼",
    defaultQuestionHint: "예) 내 연애 스타일과 잘 맞는 사람 유형이 궁금해요.",
    reportPagesLabel: "즉시 무료 연애 사고력 카드",
    highlights: [
      "내 일주 기반 연애 사고 체크리스트 6가지",
      "내가 끌리는 타입 & 연애 시 주의 포인트",
      "정밀 만세력 원국표 무료 제공",
    ],
    ctaText: "무료로 연애 사고력 확인하기",
  },
};

export const HYBRID_HOME_SECTIONS: HybridSection[] = [
  {
    title: "🏆 나의사주 대표 리포트",
    subtitle: "샘플 미리보기 · 결제 즉시 맞춤 분석 & PDF 다운로드",
    productSlugs: ["life-report", "adult-19-saju", "couple-compatibility", "child-report", "new-year"],
  },
  {
    title: "💝 무료 사주 체험",
    subtitle: "지역시 보정 정밀 만세력으로 바로 확인",
    productSlugs: ["free-sticker", "free-charm", "free-love"],
  },
  {
    title: "🪭 테마별 심층 사주",
    subtitle: "고민 분야에 딱 맞춘 질문·핵심 분석 자동 세팅",
    productSlugs: [
      "love-destiny",
      "reunion-match",
      "wealth-peak",
      "marriage-book",
      "career-timing",
      "child-talent",
      "newyear-money",
    ],
  },
];

export function getHybridProduct(slug: string): HybridProduct | undefined {
  return HYBRID_PRODUCTS[slug];
}

export function getHybridCategory(slug: string): HybridCategory | undefined {
  return HYBRID_CATEGORIES.find((c) => c.slug === slug);
}

export function getHybridProductsBySlugs(slugs: string[]): HybridProduct[] {
  return slugs.map((s) => HYBRID_PRODUCTS[s]).filter((p): p is HybridProduct => Boolean(p));
}
