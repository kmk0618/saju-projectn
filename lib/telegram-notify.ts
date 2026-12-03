export interface TelegramPaymentAlertParams {
  orderId: string;
  merchantUid: string;
  amountKrw: number;
  productSlug: string;
  productName: string;
  customerEmail?: string | null;
  utmSource?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  source?: "complete" | "webhook";
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function sendTelegramPaymentAlert(
  params: TelegramPaymentAlertParams
): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || "").trim();

  if (!token || !chatId) {
    return { sent: false, skipped: true };
  }

  const amountFmt = Number(params.amountKrw || 0).toLocaleString("ko-KR");
  const utmParts = [params.utmSource, params.utmCampaign, params.utmContent]
    .map((x) => (x || "").trim())
    .filter(Boolean);
  const utmLine = utmParts.length > 0 ? utmParts.join(" / ") : "직접 유입 (UTM 없음)";

  const nowKst = new Date().toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const lines = [
    `💰 <b>[나의사주 신규 결제]</b>`,
    `• 상품: <b>${escapeHtml(params.productName || params.productSlug)}</b>`,
    `• 금액: <b>${amountFmt}원</b>`,
    `• 고객: ${escapeHtml(params.customerEmail || "비회원/미입력")}`,
    `• 유입: ${escapeHtml(utmLine)}`,
    `• 주문번호: <code>${escapeHtml(params.merchantUid)}</code>`,
    `• 시각: ${escapeHtml(nowKst)} (${params.source === "webhook" ? "웹훅" : "결제완료"})`,
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join("\n"),
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[Telegram] sendMessage failed", res.status, errText.slice(0, 200));
      return { sent: false, error: `HTTP_${res.status}` };
    }
    return { sent: true };
  } catch (err: any) {
    console.error("[Telegram] sendMessage error", err?.message || err);
    return { sent: false, error: err?.message || "NETWORK_ERROR" };
  } finally {
    clearTimeout(timer);
  }
}

export interface TelegramErrorAlertParams {
  area: string;
  errorMessage: string;
  orderId?: string | null;
  merchantUid?: string | null;
  extra?: string | null;
}

export async function sendTelegramErrorAlert(
  params: TelegramErrorAlertParams
): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || "").trim();

  if (!token || !chatId) {
    return { sent: false, skipped: true };
  }

  const nowKst = new Date().toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const lines = [
    `🚨 <b>[나의사주 오류 발생]</b>`,
    `• 위치: <b>${escapeHtml(params.area)}</b>`,
    params.merchantUid ? `• 주문번호: <code>${escapeHtml(params.merchantUid)}</code>` : null,
    params.orderId ? `• Order ID: <code>${escapeHtml(params.orderId)}</code>` : null,
    params.extra ? `• 참고: ${escapeHtml(params.extra.slice(0, 200))}` : null,
    `• 원인: <code>${escapeHtml((params.errorMessage || "UNKNOWN").slice(0, 500))}</code>`,
    `• 시각: ${escapeHtml(nowKst)}`,
  ].filter(Boolean);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join("\n"),
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
      signal: controller.signal,
    });
    return { sent: res.ok };
  } catch (err: any) {
    console.error("[Telegram] errorAlert failed", err?.message || err);
    return { sent: false, error: err?.message || "NETWORK_ERROR" };
  } finally {
    clearTimeout(timer);
  }
}
