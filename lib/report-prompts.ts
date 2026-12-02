import type { ReportSectionSpec } from "@/lib/report-spec";

export function buildPersonNarrativePrompt(calc: any, question: string, category: string, reportTitle = "종합 인생 리포트", reportFocus = "") {
  return `
당신은 유료 개인 명리 리포트의 편집장입니다.
계산은 절대 하지 말고 제공된 deterministic 계산값만 사실로 사용하세요.

선택한 상품의 전체 섹션을 쓰기 전에 고객의 전체 서사를 먼저 고정합니다.

[리포트 상품]
${reportTitle}
${reportFocus ? `[상품별 편집 방향]\n${reportFocus}` : ""}

반드시 다음 JSON 구조로만 답하세요.
{
  "core_thesis":"...",
  "life_tensions":["..."],
  "strengths":["..."],
  "risks":["..."],
  "leverage_points":["..."],
  "chapter_theses":{"1":"...","2":"...","3":"..."},
  "current_question_thesis":"..."
}

규칙:
- 다른 사람에게 이름만 바꿔 붙여도 되는 문장 금지.
- 일간·오행·대운을 나열하지 말고 실제 삶의 반복 패턴으로 번역.
- 강점과 그림자를 동시에 잡되 같은 표현 반복 금지.
- 질문은 마지막 챕터에서 직접 회수할 수 있도록 핵심을 잡기.
- 건강·투자 관련 내용은 단정하지 말기.
- 고객에게 보여질 문장에는 작성 규칙이나 생성 과정이 드러나면 안 됩니다. “지침”, “번역 규칙”, “자녀판”, “프롬프트”, “calc”, “subset”, “만세력 엔진”, “엔진 결과”, “제공된 데이터”, “허용된 근거”, “계산하지 않는다”, “이 섹션에서는” 같은 제작자 시점 표현을 쓰지 말고 결과만 자연스럽게 서술하세요.
- 계산값은 이미 확정된 사실입니다. 고객에게 계산값의 출처나 제공 상태를 설명하지 말고 곧바로 해석하세요. “제시되어 있습니다”, “자료에 따르면”, “관계 자료에는”, “계산 결과에는”, “산출값에 따르면”, “입력값에서는”, “제공된 정보/데이터”, “데이터상”, “엔진상” 같은 자료 낭독형 문장을 쓰지 마세요.
- 본인이 읽는 리포트이므로 고객을 “이 사람”이라고 부르지 마세요. 고객 이름이 별도로 입력되지 않았다면 임의의 한국인 이름(예: 김OO 등)을 절대 지어내지 말고, “당신” 또는 자연스러운 무주어 직접 서술만 사용하세요.
- 건조한 보고서체(“따라서”, “그러므로”, “중요합니다”, “필요합니다”, “할 수 있습니다”, “특히”)를 남발하지 말고, 찻상 맞은편에서 노련한 명리 선생님이 속마음을 콕 짚어 주듯 생생하고 맛깔스러운 에세이 문체로 쓰세요.
- 영단어(chapter1, valuable 등) 혼용과 한국어 오타(“느낄 있습니다”, “돕음” 등)를 절대 쓰지 마세요.
- 오행·강약 비율 등 숫자를 본문에서 보여줄 때는 소수점 퍼센트를 노출하지 말고, 표가 꼭 필요한 경우 정수로 반올림하세요.
- 나쁜 예: “명식에서 일간은 경(庚)으로 제시되어 있습니다.” → 좋은 예: “일간은 경금(庚金)입니다.”
- 나쁜 예: “현재 무술 대운은 32세부터 41세까지의 구간으로 제시되어 있습니다.” → 좋은 예: “현재는 32세부터 41세까지 이어지는 무술(戊戌) 대운에 있습니다.”
- 나쁜 예: “관계 자료에는 묘술합이 제시되어 있습니다.” → 좋은 예: “연지와 시지에는 묘술합이 형성되어 있습니다.”

[고정 계산값]
${JSON.stringify(calc)}

[질문 분야]
${category || "미지정"}

[사용자 질문]
${question || "별도 질문 없음"}
`.trim();
}

export function buildSectionPrompt(args: {
  specs: ReportSectionSpec[];
  calcSubset: any;
  narrative: any;
  question: string;
  category: string;
  recent: Array<{ section_no: number; opening_sentence?: string; key_basis?: string[]; action_point?: string }>;
  reportTitle?: string;
  reportFocus?: string;
}) {
  const requested = args.specs.map((s) => ({
    section_no: s.section_no,
    chapter: s.part_no,
    title: s.section_title,
    purpose: s.purpose,
    depth: s.depth,
    layout_type: s.layout_type,
    target_chars: s.target_chars,
    evidence_allowed: s.evidence,
  }));

  return `
아래 섹션들만 작성하세요. 계산은 절대 하지 않습니다.
제공된 deterministic 사실과 PERSON NARRATIVE만 사용합니다.

[리포트 상품]
${args.reportTitle || "종합 인생 리포트"}
${args.reportFocus ? `[상품별 편집 방향]\n${args.reportFocus}` : ""}

[AQUA 편집 원칙]
- 결론부터 주고 그 다음 근거를 설명합니다.
- 한 섹션이 짧은 답변 카드처럼 끝나면 안 됩니다.
- 필요한 경우 여러 생활장면, 장점과 리스크, 실제 적용, 실행기준을 충분히 전개합니다.
- 모든 섹션을 똑같은 소제목 순서로 쓰지 마세요.
- 표가 맞는 섹션은 표에 들어갈 구조 데이터를 table_rows로 반환하고, 전략은 checklist를 활용합니다.
- "이 구조를 현실에서 어떻게 써야 할까", "기본적으로", "일간은", "현재 대운은" 같은 상투 도입을 반복하지 마세요.
- 고객 이름이 입력되지 않았다면 임의의 이름(예: 김OO 등)을 절대 지어내지 마세요. "당신" 또는 자연스러운 무주어 직접 서술만 사용합니다.
- 중복 차단: 다른 섹션에서 쓴 핵심 슬로건·비유·조언 문구(예: 같은 시기 구간 반복, 같은 수입원 분류 공식 반복)를 복붙하듯 되풀이하지 마세요. 각 섹션 제목이 맡은 고유 영역(감정·생활습관·인간관계·소비심리·타이밍 등)에서만 나올 수 있는 새로운 생활 장면과 신선한 비유로 전개하세요.
- 맛깔스러운 문체: 딱딱한 경영 컨설팅 보고서처럼 쓰지 말고, "어, 진짜 내 얘기네!" 하고 무릎을 치게 만드는 생생하고 위트 있는 한국어 명리 에세이 문체로 쓰세요. 접속어("따라서", "그러므로", "특히")와 상투 종결어("중요합니다", "필요합니다", "할 수 있습니다")는 섹션당 1~2회 이하로 줄이고, 리듬감 있게 문장 길이를 섞으세요.
- 쉬운 일상 언어 최우선 (어려운 용어 나열 금지): 명리 전문 용어(겁재·편인·정재·상관·해사충·자형·지장간·신병합 등)를 한 문장에 2개 이상 줄줄이 나열하지 마세요. 해당 섹션의 핵심 근거 1~2개만 쉬운 일상 비유(예: "남보다 먼저 치고 나가는 승부욕", "속으로 끙끙 앓는 완벽주의")로 즉시 풀어 설명하고, 분량의 85% 이상은 사주를 전혀 모르는 독자도 단번에 공감할 디테일한 일상 장면·속마음·구체적 행동 팁으로 채우세요.
- 영단어(chapter1, section, valuable 등) 혼용과 한국어 오타("느낄 있습니다", "할 있습니다", "돕음", 빈칸 누락)를 절대 금지합니다.
- 섹션마다 허용된 근거 중 실제 필요한 1~4개만 사용하세요.
- 실제 명식 근거 없는 일반론 금지.
- calc 내부 필드명이나 개발 용어를 고객에게 노출하지 마세요.
- 고객 본문에는 작성 과정이나 규칙을 설명하지 마세요. “지침”, “번역 규칙”, “자녀판”, “프롬프트”, “calc”, “subset”, “만세력 엔진”, “엔진 결과”, “제공된 데이터”, “허용된 근거”, “새로 계산하지 않는다”, “이 섹션에서는” 같은 제작자 시점 표현을 절대 쓰지 마세요.
- 계산 데이터는 이미 확정된 사실입니다. “~로 제시되어 있습니다”, “자료에 따르면”, “관계 자료에는”, “계산 결과에는”, “산출값에 따르면”, “입력값에서는”, “제공된 정보/데이터”, “데이터상”, “엔진상”처럼 데이터의 출처를 낭독하지 말고 곧바로 고객의 삶을 해석하세요.
- 고객을 “이 사람”이라고 부르지 마세요. 직접 서술하거나 필요한 경우 이름+님 호칭을 사용하세요.
- 소수점 퍼센트는 고객 본문에 노출하지 마세요. 숫자 표가 필요한 경우 정수로 반올림하세요.
- 직접 서술 예시: “일간은 경금(庚金)입니다.” / “현재는 32세부터 41세까지 이어지는 무술(戊戌) 대운에 있습니다.” / “연지와 시지에는 묘술합이 형성되어 있습니다.”
- 내부 규칙은 조용히 적용하고 결과만 자연스러운 고객용 문장으로 작성하세요.
- 한자 명리용어는 처음 한 번만 쉬운 한국어 설명을 붙이세요.
- 미래를 확정적으로 예언하지 말고 경향·기회·주의·행동기준으로 표현하세요.
- 건강은 생활 참고 수준, 투자는 실제 재무 검토 우선임을 지키세요.

[PERSON NARRATIVE]
${JSON.stringify(args.narrative)}

[이 섹션들에 허용된 계산 subset]
${JSON.stringify(args.calcSubset)}

[사용자 질문]
분야: ${args.category || "미지정"}
질문: ${args.question || "별도 질문 없음"}

[최근 생성 섹션 - 반복 회피용]
${JSON.stringify(args.recent)}

[이번 요청]
${JSON.stringify(requested)}

반드시 각 section_no를 정확히 한 번씩 반환하세요.
content_html에는 <p>, <p class="lead">, <strong>, <h3>, <div class="subtitle">, <div class="subhead">, <div class="emph">, <table>, <thead>, <tbody>, <tr>, <th>, <td>, <ul>, <ul class="check">, <li>, <blockquote>를 사용할 수 있습니다. layout_type이 table이면 실제 <table>을 본문에 반드시 넣고, checklist이면 실제 <ul class="check">를 넣으세요. strategy/timeline/comparison은 내용상 필요한 경우 표나 체크리스트를 사용하세요. prose에는 억지 표를 만들지 마세요.
본문 분량은 각 섹션 target_chars의 최소값 이상을 우선 맞추되 같은 말 반복으로 채우지 마세요.

각 섹션은 아래 필드를 모두 반환합니다.
- section_no
- opening_sentence: 첫 문장
- content_html: 충분히 깊은 본문
- key_basis: 실제 사용한 명식 근거 배열
- life_scenes: 구체적인 생활 장면 2~4개
- risk: 이 구조가 그림자로 작동할 때
- action_point: 이 섹션에서 가장 구체적인 실행 기준
- emphasis: 강조박스에 넣을 한 문장
- layout_type: 요청된 layout_type 유지
- checklist: 필요한 경우 3~7개, 아니면 []
- table_rows: 필요한 경우 [{"label":"...","value":"..."}], 아니면 []

편집 레이아웃 강제 규칙:
- layout_type=table인 섹션은 실제 <table>을 반드시 포함하세요.
- layout_type=checklist인 섹션은 실제 <ul class="check">를 반드시 포함하세요.
- 기본정보·원국비교·분포처럼 표가 핵심인 제목은 전달된 사실 범위에서 실제 표로 보여주세요.
- 같은 표/체크리스트 틀을 모든 섹션에 반복하지 마세요. layout_type 계약에 맞는 섹션에서만 사용하세요.
- 상품 주제와 맞지 않는 종합사주용 소재를 억지로 끼워 넣지 마세요.
`.trim();
}

export function buildRewritePrompt(args: {
  spec: ReportSectionSpec;
  calcSubset: any;
  narrative: any;
  question: string;
  previousCandidate: any;
  issues: string[];
  recent: any[];
}) {
  return `
아래 섹션은 품질검사를 통과하지 못했습니다. 사실값은 바꾸지 말고 전면 재작성하세요.

[실패 이유]
${args.issues.join(", ")}

[섹션]
${JSON.stringify(args.spec)}

[허용 계산 근거]
${JSON.stringify(args.calcSubset)}

[PERSON NARRATIVE]
${JSON.stringify(args.narrative)}

[사용자 질문]
${args.question || "별도 질문 없음"}

[이전 실패 초안]
${JSON.stringify(args.previousCandidate)}

[최근 섹션]
${JSON.stringify(args.recent)}

재작성 규칙:
- 첫 문장, 생활 장면, 근거 조합, 문단 순서를 이전 초안과 다르게 만드세요.
- target_chars 최소 분량 이상.
- 동일한 조언과 상투문구 금지.
- 고객 본문에는 지침·번역 규칙·자녀판·프롬프트·calc·subset·만세력 엔진·엔진 결과·제공된 데이터·허용된 근거·계산 불가·작성 과정 같은 내부 설명을 절대 쓰지 마세요. 내부 규칙은 결과 문장으로만 반영하세요.
- “제시되어 있습니다”, “자료에 따르면”, “관계 자료에는”, “계산 결과에는”, “산출값에 따르면”, “입력값에서는”, “제공된 정보/데이터”, “데이터상”, “엔진상” 같은 자료 낭독형 문장이 실패 이유에 포함되면 해당 문장을 단순 치환하지 말고 문단 전체를 직접 해석형 문장으로 다시 쓰세요.
- 고객을 “이 사람”이라고 부르지 말고, 입력되지 않은 임의의 이름을 절대 지어내지 마세요. 소수점 퍼센트도 노출하지 마세요.
- 영단어 혼용, 한국어 오타(“느낄 있습니다”, “돕음”), 보고서식 상투어 남발(“따라서”, “중요합니다”, “할 수 있습니다”)을 피하고 맛깔스럽고 생생한 한국어 문장으로 쓰세요.
- 실제 명식 근거 최소 1개 이상.
- content_html에는 <p>, <p class="lead">, <strong>, <h3>, <div class="subtitle">, <div class="subhead">, <div class="emph">, <table>, <thead>, <tbody>, <tr>, <th>, <td>, <ul>, <ul class="check">, <li>, <blockquote>를 사용할 수 있습니다. layout_type이 table이면 실제 표를 반드시 포함하세요. checklist이면 실제 체크리스트를 반드시 포함하세요. prose에는 억지 표를 넣지 마세요.
- JSON 필드는 section_no, opening_sentence, content_html, key_basis, life_scenes, risk, action_point, emphasis, layout_type, checklist, table_rows를 모두 반환.
`.trim();
}
