import { sendTelegramErrorAlert } from "@/lib/telegram-notify";

/* 결제 버튼 클릭 후 이탈(실패) 단계를 텔레그램으로 알린다 — 기존 오류 알림 경로 재사용 */

const STAGES = new Set([
  "input_invalid",
  "email_invalid",
  "test_order",
  "module_load",
  "prepare",
  "pay_window",
  "pay_no_uid",
  "complete",
  "unknown",
]);

const STAGE_LABEL: Record<string, string> = {
  input_invalid: "생년월일 입력 오류",
  email_invalid: "이메일 형식 오류",
  test_order: "0원 테스트 주문 실패",
  module_load: "결제 모듈 로드 실패",
  prepare: "주문 준비(prepare) 실패",
  pay_window: "결제창 취소/실패",
  pay_no_uid: "결제번호 미수신",
  complete: "결제 승인 확인 실패",
  unknown: "알 수 없는 단계",
};

// 서버리스 인스턴스 단위 간이 제한 (같은 IP 1분 6건)
const hits = new Map<string, number[]>();

export async function POST(req: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const stage = String(body.stage || "");
  if (!STAGES.has(stage)) return Response.json({ ok: false }, { status: 400 });

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "na";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 6) return Response.json({ ok: true, throttled: true });
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 500) hits.clear();

  const product = String(body.product || "").slice(0, 60);
  const message = String(body.message || "").slice(0, 300);
  const utm = String(body.utm || "").slice(0, 120);

  await sendTelegramErrorAlert({
    area: `결제 이탈 · ${STAGE_LABEL[stage] || stage}`,
    errorMessage: message || stage,
    extra: [product && `상품 ${product}`, utm && `유입 ${utm}`].filter(Boolean).join(" / ") || null,
  });
  return Response.json({ ok: true });
}
