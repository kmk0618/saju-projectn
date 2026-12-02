"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { HybridHeader } from "@/components/HybridHeader";
import { HybridFooter } from "@/components/HybridFooter";
import { getBrowserSupabase } from "@/lib/browser-supabase";

interface MyReportOrder {
  token: string;
  name: string;
  ready: boolean;
  status: string;
  completed: number;
  total: number;
  created_at: string;
}

export default function MyReportsPage() {
  const [guestMode, setGuestMode] = useState(false);
  const [page, setPage] = useState(0);
  const [orders, setOrders] = useState<MyReportOrder[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  const fetchOrders = useCallback(async (g: boolean, p: number) => {
    setLoading(true);
    setErrMsg("");
    try {
      const sb = getBrowserSupabase();
      const { data: sessData } = await sb.auth.getSession();
      const session = sessData.session;
      if (!session) {
        setLoggedIn(false);
        setOrders([]);
        setLoading(false);
        return;
      }
      setLoggedIn(true);
      const res = await fetch(`/api/my-reports?page=${p}&guest=${g ? "1" : "0"}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(
          json.error === "VERIFIED_EMAIL_REQUIRED"
            ? "가입 이메일 인증을 완료한 뒤 비회원 구매를 찾아 주세요."
            : "구매 목록을 불러오지 못했습니다."
        );
      }
      setOrders(json.orders || []);
      setHasMore(Boolean(json.has_more));
    } catch (e: unknown) {
      setErrMsg(e instanceof Error ? e.message : "목록 조회 오류");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders(guestMode, page);
  }, [fetchOrders, guestMode, page]);

  return (
    <div className="sl-root sl-dark">
      <HybridHeader />
      <main className="sl-dark-shell" style={{ padding: "26px 20px 64px", minHeight: "72vh" }}>
        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 11.5, fontWeight: 800, color: "#e8b914", letterSpacing: "0.08em" }}>
            MY REPORT
          </div>
          <h1
            style={{
              margin: "6px 0 4px",
              fontSize: 23,
              fontFamily: "AliceDigitalLearning, Pretendard, sans-serif",
            }}
          >
            구매한 사주 리포트
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: "#a1a1aa" }}>
            완성된 리포트를 웹에서 다시 열람하고 PDF로 저장할 수 있습니다.
          </p>
        </div>

        {loggedIn && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
            <button
              type="button"
              onClick={() => {
                setGuestMode(false);
                setPage(0);
              }}
              style={{
                height: 40,
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,0.16)",
                background: !guestMode ? "#65f0f0" : "rgba(255,255,255,0.05)",
                color: !guestMode ? "#070d0c" : "#d4d4d8",
                fontWeight: 800,
                fontSize: 13.5,
                cursor: "pointer",
              }}
            >
              회원 구매
            </button>
            <button
              type="button"
              onClick={() => {
                setGuestMode(true);
                setPage(0);
              }}
              style={{
                height: 40,
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,0.16)",
                background: guestMode ? "#65f0f0" : "rgba(255,255,255,0.05)",
                color: guestMode ? "#070d0c" : "#d4d4d8",
                fontWeight: 800,
                fontSize: 13.5,
                cursor: "pointer",
              }}
            >
              비회원 구매 찾기
            </button>
          </div>
        )}

        {guestMode && loggedIn && (
          <p style={{ fontSize: 12, color: "#a1a1aa", margin: "0 0 14px", lineHeight: 1.55 }}>
            비회원 구매는 결제 시 입력한 이메일과 동일한 이메일로 로그인·인증한 뒤 찾을 수 있습니다.
          </p>
        )}

        {loading ? (
          <div style={{ padding: 36, textAlign: "center", color: "#a1a1aa" }}>
            리포트 목록을 불러오는 중...
          </div>
        ) : !loggedIn ? (
          <div
            style={{
              borderRadius: 16,
              border: "1px solid rgba(255,255,255,0.12)",
              background: "rgba(255,255,255,0.04)",
              padding: 26,
              textAlign: "center",
            }}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: 18 }}>로그인 후 내 리포트를 확인하세요</h3>
            <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "#a1a1aa", lineHeight: 1.6 }}>
              회원 구매 내역과 비회원 이메일로 결제한 리포트를 한곳에서 열람·PDF 다운로드할 수
              있습니다.
            </p>
            <Link
              href="/login?next=/mypage/reports"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                height: 46,
                padding: "0 24px",
                borderRadius: 10,
                background: "#65f0f0",
                color: "#070d0c",
                fontWeight: 800,
                textDecoration: "none",
              }}
            >
              로그인하기
            </Link>
          </div>
        ) : errMsg ? (
          <div
            style={{
              borderRadius: 12,
              padding: 16,
              background: "rgba(239, 68, 68, 0.14)",
              color: "#fca5a5",
              fontSize: 13.5,
            }}
          >
            {errMsg}
          </div>
        ) : orders.length === 0 ? (
          <div
            style={{
              borderRadius: 14,
              border: "1px solid rgba(255,255,255,0.1)",
              padding: 32,
              textAlign: "center",
            }}
          >
            <p style={{ margin: "0 0 14px", color: "#a1a1aa", fontSize: 14 }}>
              아직 구매한 리포트가 없습니다.
            </p>
            <Link
              href="/"
              style={{
                display: "inline-flex",
                padding: "10px 18px",
                borderRadius: 10,
                background: "#e8b914",
                color: "#171100",
                fontWeight: 800,
                fontSize: 14,
                textDecoration: "none",
              }}
            >
              리포트 보러가기
            </Link>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {orders.map((o, idx) => {
              const badge = o.ready
                ? "완성"
                : o.status === "failed"
                  ? "확인 필요"
                  : o.status === "queued"
                    ? "대기"
                    : "생성 중";
              const detail = o.ready
                ? "리포트 완성 · 웹 열람 및 PDF 다운로드"
                : o.status === "failed"
                  ? "생성이 중단되었습니다 · 눌러서 확인"
                  : `${o.completed} / ${o.total} 섹션 작성 중`;
              return (
                <a
                  key={o.token + idx}
                  href={`/guest-report.html?token=${encodeURIComponent(o.token)}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: 15,
                    borderRadius: 14,
                    border: "1px solid rgba(255,255,255,0.12)",
                    background: "rgba(255,255,255,0.04)",
                    textDecoration: "none",
                    color: "#ffffff",
                  }}
                >
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      background: "#27272a",
                      color: "#e8b914",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 800,
                      flexShrink: 0,
                    }}
                  >
                    {page * 30 + idx + 1}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{o.name}</div>
                    <div style={{ fontSize: 12.5, color: "#a1a1aa", marginTop: 2 }}>{detail}</div>
                    <div style={{ fontSize: 11.5, color: "#71717b", marginTop: 2 }}>
                      {new Date(o.created_at).toLocaleDateString("ko-KR")} 구매
                    </div>
                  </div>
                  <span
                    style={{
                      padding: "5px 10px",
                      borderRadius: 999,
                      background: o.ready ? "rgba(101, 240, 240, 0.16)" : "rgba(232, 185, 20, 0.16)",
                      color: o.ready ? "#65f0f0" : "#f6d45f",
                      fontSize: 12,
                      fontWeight: 800,
                      flexShrink: 0,
                    }}
                  >
                    {badge}
                  </span>
                </a>
              );
            })}

            {(page > 0 || hasMore) && (
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="sl-chip"
                >
                  이전
                </button>
                <button
                  type="button"
                  disabled={!hasMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="sl-chip"
                >
                  다음
                </button>
              </div>
            )}
          </div>
        )}
      </main>
      <HybridFooter />
    </div>
  );
}
