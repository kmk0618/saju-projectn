import type { ReportSectionSpec } from "@/lib/report-spec";
import { coupleOwnershipPrompt } from "@/lib/couple/couple-concept-registry";

export const COUPLE_SECTION_ITEM_SCHEMA = {
  type:"object",additionalProperties:false,
  properties:{
    section_no:{type:"integer"},subtitle:{type:"string"},opening_sentence:{type:"string"},content_html:{type:"string"},key_basis:{type:"array",items:{type:"string"}},life_scenes:{type:"array",items:{type:"string"}},a_perspective:{type:"array",items:{type:"string"}},b_perspective:{type:"array",items:{type:"string"}},repair_actions:{type:"array",items:{type:"string"}},scripts:{type:"array",items:{type:"string"}},reframe:{type:"string"},risk:{type:"string"},action_point:{type:"string"},emphasis:{type:"string"},layout_type:{type:"string",enum:["prose","prose_callout","table","comparison","timeline","checklist","strategy","qa","mixed"]},checklist:{type:"array",items:{type:"string"}},table_rows:{type:"array",items:{type:"object",additionalProperties:false,properties:{label:{type:"string"},value:{type:"string"}},required:["label","value"]}}
  },required:["section_no","subtitle","opening_sentence","content_html","key_basis","life_scenes","a_perspective","b_perspective","repair_actions","scripts","reframe","risk","action_point","emphasis","layout_type","checklist","table_rows"]
};

export function coupleSectionSchema(sectionNo:number) {
  return { ...COUPLE_SECTION_ITEM_SCHEMA, properties: {
    ...COUPLE_SECTION_ITEM_SCHEMA.properties,
    scripts: { ...COUPLE_SECTION_ITEM_SCHEMA.properties.scripts, minItems: sectionNo===42 ? 16 : sectionNo===41 ? 8 : 1 },
    table_rows: { ...COUPLE_SECTION_ITEM_SCHEMA.properties.table_rows, minItems: sectionNo===43 ? 10 : 0 },
  } };
}

export function buildCoupleSectionGenerationPrompt(args:{spec:ReportSectionSpec;plan:any;meaning?:any;calcSubset:any;narrative:any;question:string;recent:any[];previousCandidate?:any;issues?:string[]}){
const isAdult19 = /19금|속궁합|스킨십|밤의\s*케미/.test(String(args.question || ""));
const compactRecent = (args.recent || []).slice(-8).map((r:any) => ({
  no: r?.section_no,
  open: String(r?.opening_sentence || "").slice(0, 70),
  act: String(r?.action_point || "").slice(0, 50),
}));
let prompt=`
당신은 ${isAdult19 ? "19+ 성인 전용 은밀한 속궁합·치명적 애정 본능 심층 리포트" : "유료 커플·부부 궁합 심층 리포트"}의 전문 해설가이자 편집자입니다.
${args.plan ? "아래 설계도를 바탕으로" : "아래 실제 계산 근거·관계 서사·소유권 계약을 바탕으로"} 두 사람이 실제로 읽는 완성 본문을 작성하세요.

[SECTION]
${JSON.stringify({section_no:args.spec.section_no,title:args.spec.section_title,purpose:args.spec.purpose,depth:args.spec.depth,layout_type:args.spec.layout_type,target_chars:args.spec.target_chars})}
${args.plan ? `\n[해석 설계도]\n${JSON.stringify(args.plan)}\n` : ""}${args.meaning ? `\n[관계 의미 컨텍스트]\n${JSON.stringify(args.meaning)}\n` : ""}
[허용 계산 근거]
${JSON.stringify(args.calcSubset)}

[관계 전체 서사]
${JSON.stringify(args.narrative)}

[질문]
${args.question || "우리는 왜 끌리고 왜 부딪히며, 어떻게 하면 오래 잘 지낼 수 있을까요?"}

[SECTION 소유권 계약]
${JSON.stringify(coupleOwnershipPrompt(args.spec.section_no))}

[최근 SECTION — 반복 회피]
${JSON.stringify(compactRecent)}

[완성 규칙]
- [출력 효율 필수]: 본문(content_html)은 깊이 있고 풍성하게 쓰되, 메타 요약 배열(key_basis, life_scenes, a_perspective, b_perspective, repair_actions, scripts, checklist)은 content_html의 핵심을 **각 항목 1문장 이내로 간결하게** 요약 추출해 전체 JSON 응답 속도를 높인다.
${args.spec.section_no===42 ? '- 필수: A에게 해줄 말 8개와 B에게 해줄 말 8개, 총 16개의 서로 다른 실제 대화문을 content_html에 쓰고 scripts 배열에도 모두 하나씩 담는다. 몇 개만 대표로 추출하거나 요약하지 않는다.' : ''}
${args.spec.section_no===43 ? '- 필수: 하면 안 되는 말 → 상대가 받는 메시지 → 바꾼 표현을 최소 10행의 실제 HTML 표로 작성한다. table_rows에도 같은 10행 이상을 빠짐없이 넣는다. label에는 원래 말, value에는 상대가 받는 메시지와 바꾼 표현을 함께 쓴다. 빈 배열이나 대표 행만 반환하지 않는다.' : ''}
${args.spec.section_no===41 ? '- 필수: 서로 다른 상황의 대화문 최소 8개를 content_html과 scripts 배열 양쪽에 모두 담는다.' : ''}
- 고객에게는 계산 과정이 아니라 관계 해석 결과만 보여준다.
- subtitle은 제목 아래 공감 부제. content_html에서 그대로 반복하지 않는다.
- 결론부터 시작한 뒤 A 관점/B 관점/실제 장면/서로의 오해/복구 행동을 연결한다.
- 사주 근거 하나를 설명한 뒤 반드시 '그래서 둘 사이에서 어떻게 보이는가'까지 내려간다.
- deep/critical SECTION은 생활 장면 2개 이상, A와 B 각각의 관점, 실행 행동 2개 이상, 실제 대화문 1개 이상을 포함한다.
- 한 사람만 문제라고 쓰지 않는다. 갈등은 상호작용 루프로 설명한다.
- 강점과 갈등은 같은 기질의 양면으로 설명한다.
- 좋다/나쁘다 점수, 외도·이혼·사건 예언, 정신건강 진단 금지.
- 대운·세운은 두 사람의 실제 계산값을 활용하되 미래 사건을 단정하지 않는다.
- '지침에 따라','번역 규칙','calc','subset','엔진','내부 데이터','제공된 계산값','구조 확인','참고 방법','이 섹션에서는' 같은 제작자 문구 절대 금지.
- life_scenes, a_perspective, b_perspective, repair_actions, scripts, reframe은 content_html에 실제로 들어간 내용을 추출해 반환한다.
- 원시 합충형파해 표만 놓고 끝내지 않는다.
- 같은 조언으로 분량을 채우지 않는다.
- 목표 분량은 ${args.spec.target_chars[0]}~${args.spec.target_chars[1]}자다. 분량을 늘릴 때 기존 결론을 반복하지 말고 새로운 생활 장면·상대 관점·의사결정 기준·복구 행동을 추가한다.
- SECTION 소유권 계약의 owned_concepts가 본문의 중심이어야 한다. do_not_repeat는 다른 SECTION의 전담 개념이므로 자세히 재설명하지 않는다.
- 같은 핵심 결론을 다른 표현으로 두 번 쓰지 않는다. 한 번 설명한 뒤 다음 문단은 반드시 새로운 정보로 전진한다.
- 생활 장면은 최소 3개가 서로 다른 맥락이어야 한다(예: 돈/퇴근후/가사처럼). 같은 장면의 변형만 반복하지 않는다.
- 실제 조언은 추상적인 "대화하세요/배려하세요"가 아니라 누가 언제 무엇을 어떻게 할지까지 쓴다.
- 요약 SECTION은 앞 문장을 복사하지 말고 비교표·결정 기준·체크포인트처럼 새로운 편집 방식으로 압축한다.
- 편집 구조는 사용자가 제공한 기본 부부궁합 MD의 장치만 따른다. 새 카드/새 박스/새 판정표를 임의로 만들지 않는다.
- 특히 '관계 점검 질문', '이 SECTION의 판단 기준', '유지/조정/경고', '실제 생활에서 더 깊게 보면', '관계 구조를 생활로 번역하면' 같은 반복 템플릿 제목·박스를 만들지 않는다.
- 분량 확장은 새 편집장치가 아니라 해당 SECTION 고유의 새로운 해석·생활 장면·A/B 관점·의사결정 기준·복구 행동을 본문 안에서 자연스럽게 추가하는 방식으로만 한다.
- HTML은 기본 MD에 있는 표현 방식에 맞춰 <p>, <p class="lead">, <div class="subhead">, <table>, <ul class="check">, <blockquote> 중심으로만 쓴다. <div class="emph">는 원래 MD의 강조문에 해당할 때만 제한적으로 쓴다.
- 맛깔스러운 한국어 문체와 무오타 원칙: '느낄 있습니다', '할 있습니다', '돕음' 같은 한국어 조사·의존명사 누락 오타와 영단어 혼용, 입력되지 않은 이름 환각을 절대 금지한다. '따라서·그러므로·중요합니다·할 수 있습니다' 같은 보고서 상투어는 섹션당 2회 이하로 줄이고, 두 사람의 숨은 심리를 생생하게 짚어 주는 매끄럽고 읽는 맛 나는 문장으로 쓴다.
- 쉬운 일상 언어 최우선 (어려운 용어 나열 금지): 사주 전문 용어(일간·일지·십성·합충형파해·지장간 등)를 한 문장에 2개 이상 줄줄이 나열하지 않는다. 핵심 근거 1~2개만 사주를 전혀 모르는 독자도 단번에 이해할 일상 심리·감정·행동 언어로 풀고, 나머지는 두 사람 사이에서 실제로 벌어지는 디테일한 표정·상황·감정선·실전 대화로 채운다.
${isAdult19 ? `- [19+ 성인 속궁합 톤 유지]: 품격 있으면서도 설레고 아찔한 성인 연애·친밀감 문체를 유지한다. 단조로운 가사/집안일 나열보다 두 사람의 스킨십 온도, 눈빛과 촉감의 반응 속도, 밤의 주도권, 질투와 소유욕의 결, 상대를 다시 설레게 만드는 은밀한 표현과 스킨십·대화 장면을 자연스럽게 녹여 낸다.` : ""}
${args.spec.section_no === 41 ? `- [필수 배열 개수·속도 가드] SECTION 41은 반드시 scripts 배열에 서로 다른 실전 대화 문장을 8~10개(각 1~2문장)로 채우고, content_html의 각 상황도 [상황 한 줄 + 실제 대화 1~2문장 + 핵심 반응 해설 2문장]으로 밀도 있고 간결하게(전체 본문 3,500~5,500자) 작성한다.` : ""}
${args.spec.section_no === 42 ? `- [필수 배열 개수] SECTION 42는 반드시 scripts 배열에 상대에게 힘이 되는 따뜻한 표현을 14개 이상 채워 반환한다.` : ""}
${args.spec.section_no === 43 ? `- [필수 배열 개수] SECTION 43은 반드시 table_rows 배열에 {label: "피해야 할 말", value: "바꾼 표현"} 쌍을 12개 이상 채워 반환한다.` : ""}

반드시 JSON 스키마에 맞춰 답하세요.`;
if(args.previousCandidate) prompt+=`\n\n[이전 초안 — 실패 이유를 해결해 전면 재작성]\n실패 이유: ${(args.issues||[]).join(", ")}\n${JSON.stringify(args.previousCandidate)}`;
return prompt.trim();
}
