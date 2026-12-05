import nodemailer from "nodemailer";

// 리포트 PDF 완성 시 고객 이메일 자동 발송
// 우선순위: 1) Resend REST API (RESEND_API_KEY) -> 2) SMTP (SMTP_USER + SMTP_PASS: Gmail/Naver/커스텀) -> 3) EMAIL_WEBHOOK_URL

function escapeHtml(s: string) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isEmailNotifyConfigured() {
  return Boolean(
    (process.env.RESEND_API_KEY || "").trim() ||
    ((process.env.SMTP_USER || "").trim() && (process.env.SMTP_PASS || "").trim()) ||
    (process.env.EMAIL_WEBHOOK_URL || "").trim()
  );
}

export function getEmailProviderName() {
  if ((process.env.RESEND_API_KEY || "").trim()) return "resend";
  if ((process.env.SMTP_USER || "").trim() && (process.env.SMTP_PASS || "").trim()) return "smtp";
  if ((process.env.EMAIL_WEBHOOK_URL || "").trim()) return "webhook";
  return null;
}

function resolveSmtpConfig(user: string) {
  const explicitHost = (process.env.SMTP_HOST || "").trim();
  const explicitPort = Number(process.env.SMTP_PORT || 0);
  if (explicitHost) {
    const port = explicitPort || 465;
    return { host: explicitHost, port, secure: port === 465 };
  }
  const lower = user.toLowerCase();
  if (lower.endsWith("@naver.com")) {
    return { host: "smtp.naver.com", port: 465, secure: true };
  }
  if (lower.endsWith("@daum.net") || lower.endsWith("@hanmail.net")) {
    return { host: "smtp.daum.net", port: 465, secure: true };
  }
  return { host: "smtp.gmail.com", port: 465, secure: true };
}

export async function sendReportReadyEmail(params: {
  to: string;
  productName: string;
  reportTitle: string;
  token: string;
  origin?: string;
}): Promise<{ sent: boolean; provider?: string; error?: string }> {
  const to = String(params.to || "").trim();
  if (!to || !to.includes("@")) {
    return { sent: false, error: "INVALID_EMAIL" };
  }

  const baseUrl = (params.origin || process.env.NEXT_PUBLIC_SITE_URL || "https://saju.projectn.xyz").replace(/\/+$/, "");
  const reportUrl = `${baseUrl}/guest-report.html?token=${encodeURIComponent(params.token)}`;
  const pdfViewUrl = `${baseUrl}/api/report/pdf?token=${encodeURIComponent(params.token)}`;
  const pdfDownloadUrl = `${pdfViewUrl}&download=1`;

  const title = params.reportTitle || params.productName || "나의사주 개인맞춤 리포트";
  const subject = `[나의사주] 주문하신 "${title}" 리포트가 완성되었습니다`;

  const html = `
<!doctype html>
<html lang="ko">
<head><meta charset="utf-8"/></head>
<body style="margin:0;padding:24px;background:#f8f7f3;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#171717;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e8e3d9;border-radius:18px;overflow:hidden;">
    <div style="background:#111111;color:#ffffff;padding:28px 26px;">
      <div style="font-size:12px;font-weight:800;letter-spacing:0.12em;color:#e8b914;margin-bottom:8px;">나의사주 · MY REPORT</div>
      <h1 style="margin:0;font-size:22px;line-height:1.4;font-weight:800;">리포트가 완성되었습니다</h1>
      <p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#d6d3cd;">
        주문하신 <strong>${escapeHtml(title)}</strong>의 심층 분석과 PDF 제작이 모두 완료되었습니다.
      </p>
    </div>
    <div style="padding:26px;">
      <p style="margin:0 0 18px;font-size:14px;line-height:1.7;color:#333;">
        아래 버튼을 눌러 바로 열람하거나 PDF 파일로 평생 소장하실 수 있습니다.
      </p>
      <div style="margin:20px 0;">
        <a href="${escapeHtml(reportUrl)}" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:14px 22px;border-radius:12px;margin-right:8px;margin-bottom:8px;">리포트 바로보기</a>
        <a href="${escapeHtml(pdfDownloadUrl)}" style="display:inline-block;background:#e8b914;color:#171100;text-decoration:none;font-weight:800;font-size:15px;padding:14px 22px;border-radius:12px;margin-bottom:8px;">PDF 다운로드</a>
      </div>
      <div style="margin-top:18px;padding:14px;background:#faf8f2;border:1px solid #ece6d9;border-radius:12px;font-size:12px;line-height:1.65;color:#666;word-break:break-all;">
        버튼이 열리지 않으면 아래 링크를 브라우저에 붙여넣어 주세요.<br/>
        <a href="${escapeHtml(reportUrl)}" style="color:#8a6700;">${escapeHtml(reportUrl)}</a>
      </div>
      <p style="margin:20px 0 0;font-size:12px;color:#888;line-height:1.6;">
        본 메일은 나의사주(saju.projectn.xyz) 리포트 제작 완료 안내를 위해 자동 발송되었습니다.
      </p>
    </div>
  </div>
</body>
</html>`.trim();

  const text = [
    `[나의사주] 주문하신 "${title}" 리포트가 완성되었습니다.`,
    "",
    `리포트 바로보기: ${reportUrl}`,
    `PDF 다운로드: ${pdfDownloadUrl}`,
    "",
    "언제든 위 링크로 다시 열람 및 PDF 저장이 가능합니다.",
  ].join("\n");

  // 1) Resend REST API
  const resendKey = (process.env.RESEND_API_KEY || "").trim();
  const from = (process.env.EMAIL_FROM || "나의사주 <noreply@saju.projectn.xyz>").trim();

  if (resendKey) {
    try {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from, to: [to], subject, html, text }),
        cache: "no-store",
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => "");
        console.error("RESEND_EMAIL_FAILED", resp.status, errText.slice(0, 400));
        return { sent: false, provider: "resend", error: `RESEND_${resp.status}:${errText.slice(0, 200)}` };
      }
      return { sent: true, provider: "resend" };
    } catch (e: any) {
      console.error("RESEND_EMAIL_ERROR", e);
      return { sent: false, provider: "resend", error: e?.message || String(e) };
    }
  }

  // 2) SMTP (Gmail / Naver / Custom SMTP)
  const smtpUser = (process.env.SMTP_USER || "").trim();
  const smtpPass = (process.env.SMTP_PASS || "").trim();
  if (smtpUser && smtpPass) {
    try {
      const cfg = resolveSmtpConfig(smtpUser);
      const transporter = nodemailer.createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: cfg.secure,
        auth: { user: smtpUser, pass: smtpPass },
      });
      const smtpFrom = (process.env.EMAIL_FROM || `나의사주 <${smtpUser}>`).trim();
      await transporter.sendMail({
        from: smtpFrom,
        to,
        subject,
        text,
        html,
      });
      return { sent: true, provider: "smtp" };
    } catch (e: any) {
      console.error("SMTP_EMAIL_ERROR", e);
      return { sent: false, provider: "smtp", error: e?.message || String(e) };
    }
  }

  // 3) Webhook 폴백
  const webhookUrl = (process.env.EMAIL_WEBHOOK_URL || "").trim();
  if (webhookUrl) {
    try {
      const resp = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.EMAIL_WEBHOOK_SECRET ? { "x-email-secret": process.env.EMAIL_WEBHOOK_SECRET } : {}),
        },
        body: JSON.stringify({ from, to, subject, html, text, reportUrl, pdfDownloadUrl }),
        cache: "no-store",
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => "");
        return { sent: false, provider: "webhook", error: `WEBHOOK_${resp.status}:${errText.slice(0, 200)}` };
      }
      return { sent: true, provider: "webhook" };
    } catch (e: any) {
      return { sent: false, provider: "webhook", error: e?.message || String(e) };
    }
  }

  return { sent: false, error: "EMAIL_NOT_CONFIGURED" };
}
