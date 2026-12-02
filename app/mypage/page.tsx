"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HybridHeader } from "@/components/HybridHeader";
import { HybridFooter } from "@/components/HybridFooter";
import { type BirthProfileRow, getBrowserSupabase } from "@/lib/browser-supabase";
import { REGIONS } from "@/lib/hybrid-catalog";

export default function MyPageProfiles() {
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<BirthProfileRow[]>([]);
  const [adding, setAdding] = useState(false);

  const [label, setLabel] = useState("");
  const [relationship, setRelationship] = useState("self");
  const [birthDate, setBirthDate] = useState("");
  const [calendarType, setCalendarType] = useState<"solar" | "lunar" | "lunarLeap">("solar");
  const [gender, setGender] = useState<"남" | "여">("여");
  const [hour, setHour] = useState("12");
  const [unknownTime, setUnknownTime] = useState(false);
  const [regionIdx, setRegionIdx] = useState(0);
  const [msg, setMsg] = useState("");

  const loadProfiles = async () => {
    const sb = getBrowserSupabase();
    const { data } = await sb.auth.getSession();
    const u = data.session?.user;
    if (!u) {
      setUser(null);
      setLoading(false);
      return;
    }
    setUser({ id: u.id, email: u.email });
    const { data: rows } = await sb
      .from("birth_profiles")
      .select("*")
      .order("is_primary", { ascending: false });
    setProfiles((rows || []) as BirthProfileRow[]);
    setLoading(false);
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setMsg("");
    if (!label.trim() || !/^\d{4}\.\d{2}\.\d{2}$/.test(birthDate)) {
      setMsg("이름(별칭)과 생년월일(YYYY.MM.DD)을 정확히 입력해 주세요.");
      return;
    }
    const [y, m, d] = birthDate.split(".").map(Number);
    const reg = REGIONS[regionIdx] || REGIONS[0];
    const sb = getBrowserSupabase();
    const { error } = await sb.from("birth_profiles").insert({
      user_id: user.id,
      label: label.trim(),
      relationship,
      birth_year: y,
      birth_month: m,
      birth_day: d,
      birth_hour: unknownTime ? null : Number(hour),
      birth_minute: 0,
      unknown_time: unknownTime,
      calendar_type: calendarType,
      gender,
      region_name: reg.name,
      longitude: reg.lon,
      is_primary: profiles.length === 0,
    });
    if (error) {
      setMsg("저장 실패: " + error.message);
      return;
    }
    setLabel("");
    setBirthDate("");
    setAdding(false);
    loadProfiles();
  };

  const handleDelete = async (id: string) => {
    const sb = getBrowserSupabase();
    await sb.from("birth_profiles").delete().eq("id", id);
    loadProfiles();
  };

  return (
    <div className="sl-root sl-dark">
      <HybridHeader />
      <main className="sl-dark-shell" style={{ padding: "26px 20px 64px", minHeight: "70vh" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontFamily: "AliceDigitalLearning, Pretendard, sans-serif" }}>
              내 사주 · 가족 프로필
            </h1>
            <p style={{ margin: "4px 0 0", fontSize: 13, color: "#a1a1aa" }}>
              저장해두면 상품마다 출생정보를 다시 입력하지 않아도 됩니다.
            </p>
          </div>
          {user && (
            <button
              type="button"
              onClick={() => setAdding(!adding)}
              style={{
                padding: "8px 13px",
                borderRadius: 8,
                border: 0,
                background: "#65f0f0",
                color: "#070d0c",
                fontWeight: 800,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              {adding ? "닫기" : "+ 추가"}
            </button>
          )}
        </div>

        {loading ? (
          <div style={{ padding: 32, textAlign: "center", color: "#a1a1aa" }}>불러오는 중...</div>
        ) : !user ? (
          <div
            style={{
              borderRadius: 14,
              border: "1px solid rgba(255,255,255,0.12)",
              background: "rgba(255,255,255,0.04)",
              padding: 24,
              textAlign: "center",
            }}
          >
            <p style={{ margin: "0 0 16px", fontSize: 14, color: "#d4d4d8" }}>
              로그인 후 나와 가족의 사주 프로필을 저장하고 관리할 수 있습니다.
            </p>
            <Link
              href="/login?next=/mypage"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                height: 44,
                padding: "0 22px",
                borderRadius: 10,
                background: "#65f0f0",
                color: "#070d0c",
                fontWeight: 800,
                textDecoration: "none",
              }}
            >
              로그인하러 가기
            </Link>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {adding && (
              <form
                onSubmit={handleAdd}
                style={{
                  borderRadius: 14,
                  border: "1px solid rgba(101, 240, 240, 0.35)",
                  background: "rgba(255,255,255,0.04)",
                  padding: 18,
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                <input
                  className="sl-input"
                  placeholder="이름 / 별칭 (예: 내 프로필, 첫째)"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <select
                    className="sl-select"
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                  >
                    <option value="self">본인</option>
                    <option value="spouse">배우자·연인</option>
                    <option value="child">자녀</option>
                    <option value="parent">부모님</option>
                    <option value="other">기타</option>
                  </select>
                  <select
                    className="sl-select"
                    value={gender}
                    onChange={(e) => setGender(e.target.value as "남" | "여")}
                  >
                    <option value="여">여성</option>
                    <option value="남">남성</option>
                  </select>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 8 }}>
                  <input
                    className="sl-input"
                    placeholder="1990.05.15"
                    maxLength={10}
                    value={birthDate}
                    onChange={(e) => {
                      const dig = e.target.value.replace(/\D/g, "").slice(0, 8);
                      setBirthDate(
                        dig.length <= 4
                          ? dig
                          : dig.length <= 6
                            ? `${dig.slice(0, 4)}.${dig.slice(4)}`
                            : `${dig.slice(0, 4)}.${dig.slice(4, 6)}.${dig.slice(6)}`
                      );
                    }}
                  />
                  <select
                    className="sl-select"
                    value={calendarType}
                    onChange={(e) =>
                      setCalendarType(e.target.value as "solar" | "lunar" | "lunarLeap")
                    }
                  >
                    <option value="solar">양력</option>
                    <option value="lunar">음력(평달)</option>
                    <option value="lunarLeap">음력(윤달)</option>
                  </select>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, alignItems: "center" }}>
                  <select
                    className="sl-select"
                    disabled={unknownTime}
                    value={hour}
                    onChange={(e) => setHour(e.target.value)}
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={String(h)}>
                        {String(h).padStart(2, "0")}시
                      </option>
                    ))}
                  </select>
                  <label style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center" }}>
                    <input
                      type="checkbox"
                      checked={unknownTime}
                      onChange={(e) => setUnknownTime(e.target.checked)}
                    />
                    시간 모름
                  </label>
                </div>
                <select
                  className="sl-select"
                  value={regionIdx}
                  onChange={(e) => setRegionIdx(Number(e.target.value))}
                >
                  {REGIONS.map((r, i) => (
                    <option key={r.name} value={i}>
                      출생지역: {r.name}
                    </option>
                  ))}
                </select>
                {msg && <div style={{ color: "#fca5a5", fontSize: 13 }}>{msg}</div>}
                <button type="submit" className="sl-primary-btn">
                  프로필 저장
                </button>
              </form>
            )}

            {profiles.length === 0 ? (
              <div
                style={{
                  borderRadius: 14,
                  border: "1px solid rgba(255,255,255,0.1)",
                  padding: 28,
                  textAlign: "center",
                  color: "#a1a1aa",
                  fontSize: 14,
                }}
              >
                아직 저장된 프로필이 없습니다. 상단 + 추가 버튼으로 등록해 보세요.
              </div>
            ) : (
              profiles.map((pf) => (
                <div
                  key={pf.id}
                  style={{
                    borderRadius: 14,
                    border: "1px solid rgba(255,255,255,0.1)",
                    background: "rgba(255,255,255,0.04)",
                    padding: 16,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 16 }}>
                      {pf.label}{" "}
                      <span style={{ fontSize: 12, color: "#65f0f0", fontWeight: 700 }}>
                        ({pf.gender === "male" || pf.gender === "남" ? "남" : "여"})
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: "#a1a1aa", marginTop: 4 }}>
                      {pf.calendar_type === "lunar"
                        ? "음력 "
                        : pf.calendar_type === "lunarLeap"
                          ? "윤달 "
                          : "양력 "}
                      {pf.birth_year}.{String(pf.birth_month).padStart(2, "0")}.
                      {String(pf.birth_day).padStart(2, "0")} ·{" "}
                      {pf.unknown_time || pf.birth_hour === null
                        ? "시간 미상"
                        : `${String(pf.birth_hour).padStart(2, "0")}시`}{" "}
                      {pf.region_name ? `· ${pf.region_name}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(pf.id)}
                    style={{
                      border: "1px solid rgba(255,255,255,0.16)",
                      background: "transparent",
                      color: "#fca5a5",
                      borderRadius: 8,
                      padding: "6px 10px",
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    삭제
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </main>
      <HybridFooter />
    </div>
  );
}
