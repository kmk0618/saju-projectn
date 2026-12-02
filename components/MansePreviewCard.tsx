const CHEONGAN = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
const CHEONGAN_HAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const JIJI = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
const JIJI_HAN = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const EL_COLORS: Record<string, string> = {
  목: "#22c55e",
  화: "#ef4444",
  토: "#eab308",
  금: "#a1a1aa",
  수: "#3b82f6",
};
const EL_HAN: Record<string, string> = { 목: "木", 화: "火", 토: "土", 금: "金", 수: "水" };

export interface SajuCalcPayload {
  saju: {
    year: { gan: string; ji: string };
    month: { gan: string; ji: string; jie?: string };
    day: { gan: string; ji: string };
    hour: { gan: string; ji: string } | null;
  };
  ilgan: string;
  ilgan_strength: string;
  strength_index?: { score?: number; pct?: number; label?: string };
  useful_god_candidates?: {
    primary?: string | string[];
    eokbu?: string | string[];
    johu?: string | string[];
    priority?: string | string[];
    note?: string;
  };
  twelve_stages?: Record<string, string>;
  ddi: string;
  gender: string;
  ohaeng_distribution: Record<string, number>;
  ohaeng_strongest: string;
  ohaeng_weakest: string;
  ohaeng_lacking: string[];
  hidden_stems?: Record<string, string[]>;
  birth_solar: { year: number; month: number; day: number };
  birth_time?: {
    hour: number;
    minute: number;
    effective_hm: string;
    correction_minutes: number;
    region: string | null;
  } | null;
  daeun?: Array<{ age_start: number; age_end: number; gan: string; ji: string }>;
}

export function MansePreviewCard({
  calc,
  title = "정밀 만세력 사주 원국표",
}: {
  calc: SajuCalcPayload;
  title?: string;
}) {
  const cols = [
    { key: "시", label: "시주", p: calc.saju.hour },
    { key: "일", label: "일주", p: calc.saju.day },
    { key: "월", label: "월주", p: calc.saju.month },
    { key: "연", label: "년주", p: calc.saju.year },
  ];

  const dayIdx = CHEONGAN.indexOf(calc.saju.day.gan);
  const dayJiIdx = JIJI.indexOf(calc.saju.day.ji);
  const dayHanja = `${CHEONGAN_HAN[dayIdx] || ""}${JIJI_HAN[dayJiIdx] || ""}`;

  const totalEl =
    Object.values(calc.ohaeng_distribution || {}).reduce((a, b) => a + b, 0) || 1;

  const toArr = (v: unknown): string[] => {
    if (Array.isArray(v)) return v.map(String).filter(Boolean);
    if (typeof v === "string" && v.trim()) {
      return v
        .split(/[·,/,\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  };

  const eokbuArr = toArr(calc.useful_god_candidates?.eokbu);
  const johuArr = toArr(calc.useful_god_candidates?.johu);
  const yongsinText = (() => {
    if (eokbuArr.length && johuArr.length) {
      if (eokbuArr.join(",") === johuArr.join(",")) {
        return `${eokbuArr.join("·")} (억부·조후 일치)`;
      }
      return `억부 ${eokbuArr.join("·")} · 조후 ${johuArr.join("·")}`;
    }
    const fallback = [
      ...toArr(calc.useful_god_candidates?.primary),
      ...eokbuArr,
      ...johuArr,
      ...toArr(calc.useful_god_candidates?.priority),
    ];
    const uniq = Array.from(new Set(fallback));
    return uniq.length ? uniq.join(" · ") : calc.ohaeng_weakest || "-";
  })();

  return (
    <div className="sl-manse-card">
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: "#65f0f0", letterSpacing: "0.06em" }}>
          {title}
        </div>
        <h3
          style={{
            margin: "6px 0 4px",
            fontSize: 19,
            fontFamily: "AliceDigitalLearning, Pretendard, sans-serif",
          }}
        >
          {calc.saju.day.gan}
          {calc.saju.day.ji}일주 ({dayHanja}) · {calc.ddi}띠 ({calc.gender})
        </h3>
        <div style={{ fontSize: 12.5, color: "#a1a1aa" }}>
          양력 {calc.birth_solar.year}.{String(calc.birth_solar.month).padStart(2, "0")}.
          {String(calc.birth_solar.day).padStart(2, "0")}
          {calc.birth_time
            ? ` · 지역시 보정 ${calc.birth_time.effective_hm} (${calc.birth_time.region || "서울"} ${
                calc.birth_time.correction_minutes >= 0 ? "+" : ""
              }${calc.birth_time.correction_minutes}분)`
            : " · 출생시간 미상"}
        </div>
      </div>

      {/* 4 Pillars */}
      <div className="sl-pillars-4">
        {cols.map((c) => {
          const gIdx = c.p ? CHEONGAN.indexOf(c.p.gan) : -1;
          const jIdx = c.p ? JIJI.indexOf(c.p.ji) : -1;
          const stage = calc.twelve_stages?.[c.key] || "";
          const hidden = calc.hidden_stems?.[c.key]?.join("·") || "";
          return (
            <div key={c.key} className="sl-pillar-col">
              <span style={{ fontSize: 11, color: "#a1a1aa" }}>{c.label}</span>
              <img
                src={gIdx >= 0 ? `/ui/saju/icon-2/tiangan/${gIdx}.png` : "/ui/saju/icon-2/tiangan/none.png"}
                alt={c.p?.gan || "미상"}
              />
              <img
                src={jIdx >= 0 ? `/ui/saju/icon-2/jiji/${jIdx}.png` : "/ui/saju/icon-2/jiji/none.png"}
                alt={c.p?.ji || "미상"}
              />
              <span style={{ fontSize: 11.5, fontWeight: 700, color: "#fafafa" }}>
                {c.p ? `${c.p.gan}${c.p.ji}` : "미상"}
              </span>
              {stage && (
                <span style={{ fontSize: 10.5, color: "#65f0f0", fontWeight: 700 }}>{stage}</span>
              )}
              {hidden && <span style={{ fontSize: 10, color: "#71717b" }}>{hidden}</span>}
            </div>
          );
        })}
      </div>

      {/* 5 Elements */}
      <div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 12,
            color: "#a1a1aa",
            marginBottom: 8,
          }}
        >
          <strong style={{ color: "#e4e4e7" }}>오행 분포</strong>
          <span>
            최다 <strong style={{ color: "#65f0f0" }}>{calc.ohaeng_strongest}</strong> · 부족{" "}
            <strong style={{ color: "#f6d45f" }}>
              {calc.ohaeng_lacking?.length ? calc.ohaeng_lacking.join(",") : calc.ohaeng_weakest}
            </strong>
          </span>
        </div>
        <div className="sl-elements-5">
          {["목", "화", "토", "금", "수"].map((k) => {
            const cnt = calc.ohaeng_distribution?.[k] ?? 0;
            const pct = Math.round((cnt / totalEl) * 100);
            return (
              <div key={k} className="sl-el-pill">
                <div
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: "50%",
                    background: EL_COLORS[k],
                    color: "#fff",
                    fontSize: 12,
                    fontWeight: 800,
                    margin: "0 auto 4px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {EL_HAN[k]}
                </div>
                <div style={{ fontSize: 12, fontWeight: 700 }}>{cnt}개</div>
                <div style={{ fontSize: 10, color: "#a1a1aa" }}>{pct}%</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Strength & Useful God */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 8,
          fontSize: 12.5,
        }}
      >
        <div
          style={{
            padding: "10px 12px",
            borderRadius: 10,
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.09)",
          }}
        >
          <div style={{ fontSize: 11, color: "#a1a1aa" }}>신강 · 신약 (7단계)</div>
          <div style={{ fontWeight: 800, color: "#65f0f0", marginTop: 2 }}>
            {calc.ilgan_strength}
            {calc.strength_index?.pct != null ? ` (${Math.round(calc.strength_index.pct)}%)` : ""}
          </div>
        </div>
        <div
          style={{
            padding: "10px 12px",
            borderRadius: 10,
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.09)",
          }}
        >
          <div style={{ fontSize: 11, color: "#a1a1aa" }}>핵심 보완 오행(용신 후보)</div>
          <div style={{ fontWeight: 800, color: "#f6d45f", marginTop: 2 }}>
            {yongsinText}
          </div>
        </div>
      </div>
    </div>
  );
}
