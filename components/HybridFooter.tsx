export function HybridFooter() {
  return (
    <footer className="sl-footer">
      <div className="sl-footer-in">
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
          <span className="sl-brand-mark">命</span>
          <span style={{ fontWeight: 800, fontSize: 18, color: "#111827" }}>나의사주</span>
        </div>

        <div>
          <strong style={{ color: "#374151" }}>라이즈업메이커스</strong> · 대표 김민경 · 사업자등록번호
          810-07-01254
          <br />
          경기도 화성시 동탄구 동탄대로24길 199, 475동 1103호(영천동, 동탄역 포레너스)
          <br />
          고객센터{" "}
          <a href="tel:050713905207" style={{ textDecoration: "underline", color: "#4b5563" }}>
            0507-1390-5207
          </a>{" "}
          · 이메일{" "}
          <a
            href="mailto:lovemk0618@naver.com"
            style={{ textDecoration: "underline", color: "#4b5563" }}
          >
            lovemk0618@naver.com
          </a>
          <br />
          통신판매업 신고번호 2022-제주화북-0011호 · 서비스 URL: https://saju.projectn.xyz
          <br />
          전통 명리 해석을 바탕으로 한 참고용 디지털 콘텐츠이며 의료·법률·투자 결과를 보장하지
          않습니다.
        </div>

        <div className="sl-footer-links">
          <a href="/terms.html">이용약관</a>
          <a href="/privacy.html">개인정보처리방침</a>
          <a href="/refund.html">환불·취소 정책</a>
          <a href="/review.html">후기 작성</a>
          <a href="/business.html">사업자정보</a>
        </div>

        <p style={{ margin: "6px 0 0", color: "#6b7280" }}>
          © 2026 라이즈업메이커스. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
