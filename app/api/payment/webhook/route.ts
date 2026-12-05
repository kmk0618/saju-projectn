import { NextResponse, after } from "next/server";
import { getAdminSupabase, getPortOneV1Payment, markOrderPaidFromPortOneV1 } from "@/lib/portone";
import { sendMetaCapiPurchase } from "@/lib/meta-capi";
import { sendTelegramPaymentAlert, sendTelegramErrorAlert } from "@/lib/telegram-notify";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const body: any = await req.json().catch(() => null);
    const impUid = String(body?.imp_uid || "").trim();
    const merchantUid = String(body?.merchant_uid || "").trim();
    if (!impUid || !merchantUid) {
      return NextResponse.json({ ok: false, error: "IMP_UID_AND_MERCHANT_UID_REQUIRED" }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const { data: exactOrder, error } = await sb
      .from("orders")
      .select("id,user_id,guest_access_token,guest_email,merchant_uid,amount_krw,status,payment_payload")
      .eq("merchant_uid", merchantUid)
      .maybeSingle();

    if (error) return NextResponse.json({ ok: false, error: "ORDER_LOOKUP_FAILED" }, { status: 500 });
    let order = exactOrder;
    if (!order && /^saju-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{11}$/.test(merchantUid)) {
      const { data: matches, error: matchError } = await sb.from("orders").select("id,user_id,guest_access_token,guest_email,merchant_uid,amount_krw,status,payment_payload").like("merchant_uid", `${merchantUid}%`).limit(2);
      if (matchError || matches?.length !== 1) return NextResponse.json({ ok: false, error: "ORDER_LOOKUP_AMBIGUOUS" }, { status: 409 });
      order = matches[0];
    }
    if (!order) return NextResponse.json({ ok: true, ignored: "ORDER_NOT_FOUND" });
    if (order.status === "paid") return NextResponse.json({ ok: true, already_paid: true });
    if (order.status !== "pending") return NextResponse.json({ ok: true, ignored: "ORDER_NOT_PENDING" });

    const payment = await getPortOneV1Payment(impUid);
    if (String(payment.status || "").toLowerCase() !== "paid") {
      return NextResponse.json({ ok: true, ignored: `STATUS_${payment.status || "UNKNOWN"}` });
    }

    const updated = await markOrderPaidFromPortOneV1(sb, order, payment);

    const payloadObj = (order.payment_payload && typeof order.payment_payload === "object" ? order.payment_payload : {}) as any;
    const attr = payloadObj.attribution && typeof payloadObj.attribution === "object" ? payloadObj.attribution : {};
    await Promise.allSettled([
      sendMetaCapiPurchase({
        orderId: String(updated.id),
        amountKrw: Number(order.amount_krw || 0),
        productSlug: String(payloadObj.storefront_slug || payloadObj.product_slug || "saju-report"),
        productName: String(payloadObj.product_name || payloadObj.storefront_slug || "나의사주 리포트"),
        email: order.guest_email || payloadObj.member_email || null,
        sourceUrl: attr.landing_url || "https://saju.projectn.xyz/",
        fbp: attr.fbp || null,
        fbc: attr.fbc || null,
      }),
      sendTelegramPaymentAlert({
        orderId: String(updated.id),
        merchantUid: String(order.merchant_uid),
        amountKrw: Number(order.amount_krw || 0),
        productSlug: String(payloadObj.storefront_slug || payloadObj.product_slug || "saju-report"),
        productName: String(payloadObj.product_name || payloadObj.storefront_slug || "나의사주 리포트"),
        customerEmail: order.guest_email || payloadObj.member_email || null,
        utmSource: attr.utm_source || null,
        utmCampaign: attr.utm_campaign || null,
        utmContent: attr.utm_content || null,
        source: "webhook",
      }),
    ]);

    if (updated.guest_access_token) {
      const generateUrl = new URL("/api/report/generate", req.url).toString();
      after(async () => {
        try {
          await fetch(generateUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: updated.guest_access_token, background: true }),
            cache: "no-store",
          });
        } catch (err) {
          console.error("PAYMENT_WEBHOOK_KICK_REPORT_FAILED", err);
        }
      });
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("PORTONE_V1_WEBHOOK_ERROR", e);
    await sendTelegramErrorAlert({
      area: "결제 웹훅 (/api/payment/webhook)",
      errorMessage: e?.message || String(e),
    });
    return NextResponse.json({ ok: false, error: e?.message || String(e) }, { status: 500 });
  }
}
