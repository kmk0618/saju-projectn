"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getBrowserSupabase } from "@/lib/browser-supabase";

export function HybridHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const sb = getBrowserSupabase();
    sb.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email ?? null);
      setChecked(true);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_ev, session) => {
      setUserEmail(session?.user?.email ?? null);
      setChecked(true);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    const sb = getBrowserSupabase();
    await sb.auth.signOut();
    setUserEmail(null);
    setOpen(false);
    window.location.href = "/";
  };

  return (
    <header className="sl-header">
      <div className="sl-header-in">
        <Link href="/" className="sl-brand">
          <span className="sl-brand-mark">命</span>
          <span className="sl-brand-text">나의사주</span>
        </Link>

        <button
          type="button"
          className="sl-menu-btn"
          aria-label="메뉴"
          onClick={() => setOpen(true)}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
            <path d="M4 6h16" />
            <path d="M4 12h16" />
            <path d="M4 18h16" />
          </svg>
        </button>
      </div>

      {open && (
        <div
          className="sl-drawer-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="sl-drawer" role="dialog" aria-label="메뉴">
            <div className="sl-drawer-head">
              <h2 className="sl-drawer-title">메뉴</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setOpen(false)}
                style={{
                  border: 0,
                  background: "transparent",
                  fontSize: 22,
                  cursor: "pointer",
                  padding: "4px 8px",
                  color: "#4b5563",
                }}
              >
                ×
              </button>
            </div>

            <nav className="sl-drawer-nav">
              <Link
                href="/"
                onClick={() => setOpen(false)}
                className={`sl-drawer-link ${pathname === "/" ? "active" : ""}`}
              >
                <span>🏠</span>
                <span>사주 홈</span>
              </Link>
              <Link
                href="/mypage"
                onClick={() => setOpen(false)}
                className={`sl-drawer-link ${pathname === "/mypage" ? "active" : ""}`}
              >
                <span>📅</span>
                <span>내 사주 · 가족 프로필</span>
              </Link>
              <Link
                href="/mypage/reports"
                onClick={() => setOpen(false)}
                className={`sl-drawer-link ${pathname === "/mypage/reports" ? "active" : ""}`}
              >
                <span>📄</span>
                <span>MY REPORT (구매 리포트)</span>
              </Link>
              <a
                href="/sample-life.html"
                onClick={() => setOpen(false)}
                className="sl-drawer-link"
              >
                <span>✨</span>
                <span>샘플 리포트 미리보기</span>
              </a>
              <Link
                href="/c/free"
                onClick={() => setOpen(false)}
                className={`sl-drawer-link ${pathname === "/c/free" ? "active" : ""}`}
              >
                <span>💝</span>
                <span>무료 사주 체험</span>
              </Link>
            </nav>

            <div className="sl-drawer-foot">
              {!checked ? (
                <div style={{ textAlign: "center", fontSize: 13, color: "#9ca3af", padding: 12 }}>
                  세션 확인 중...
                </div>
              ) : userEmail ? (
                <>
                  <div
                    style={{
                      padding: "12px 14px",
                      borderRadius: 10,
                      background: "#f9fafb",
                      border: "1px solid #e5e7eb",
                    }}
                  >
                    <div style={{ fontSize: 12, color: "#6b7280", fontWeight: 600 }}>로그인 계정</div>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: "#111827",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        marginTop: 2,
                      }}
                    >
                      {userEmail}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    style={{
                      width: "100%",
                      height: 44,
                      borderRadius: 10,
                      border: "1px solid #d1d5db",
                      background: "#ffffff",
                      color: "#374151",
                      fontWeight: 700,
                      fontSize: 14,
                      cursor: "pointer",
                    }}
                  >
                    로그아웃
                  </button>
                </>
              ) : (
                <Link
                  href="/login?next=/"
                  onClick={() => setOpen(false)}
                  style={{
                    width: "100%",
                    height: 46,
                    borderRadius: 10,
                    background: "#111827",
                    color: "#ffffff",
                    fontWeight: 700,
                    fontSize: 15,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    textDecoration: "none",
                  }}
                >
                  로그인 / 회원가입
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
