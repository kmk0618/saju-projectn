import { NextResponse, after } from "next/server";
import { getAdminSupabase, getPortOneV1Payment, getPortOneV1PaymentForOrder, markOrderPaidFromPortOneV1 } from "@/lib/portone";
import { sendMetaCapiPurchase } from "@/lib/meta-capi";
import { sendTelegramPaymentAlert, sendTelegramErrorAlert } from "@/lib/telegram-notify";

export const runtime = "nodejs";
export const maxDuration = 30;

function J(data: any, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) return J({ ok: false, error: "INVALID_JSON" }, 400);

    const orderId = String(body.order_id || "").trim();
    const merchantUid = String(body.merchant_uid || "").trim();
    const impUid = String(body.imp_uid || "").trim();
    const guestToken = String(body.guest_token || "").trim();
    if (!orderId || !merchantUid) {
      return J({ ok: false, error: "ORDER_MERCHANT_REQUIRED" }, 400);
    }

    const sb = getAdminSupabase();
    const { data: order, error: orderError } = await sb
      .from("orders")
      .select("id,user_id,guest_access_token,guest_email,merchant_uid,amount_krw,status,payment_payload")
      .eq("id", orderId)
      .maybeSingle();

    if (orderError) return J({ ok: false, error: "ORDER_LOOKUP_FAILED", detail: orderError.message }, 500);
    if (!order) return J({ ok: false, error: "ORDER_NOT_FOUND" }, 404);
    if (String(order.merchant_uid) !== merchantUid) return J({ ok: false, error: "MERCHANT_UID_MISMATCH" }, 409);

    if (order.user_id) {
      const authHeader = req.headers.get("authorization") || "";
      const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!accessToken) return J({ ok: false, error: "LOGIN_REQUIRED" }, 401);
      const { data, error } = await sb.auth.getUser(accessToken);
      if (error || !data?.user || data.user.id !== order.user_id) {
        return J({ ok: false, error: "ORDER_ACCESS_DENIED" }, 403);
      }
    } else if (!guestToken || guestToken !== order.guest_access_token) {
      return J({ ok: false, error: "ORDER_ACCESS_DENIED" }, 403);
    }

    if (order.status === "paid") {
      return J({ ok: true, already_paid: true, guest_token: order.guest_access_token });
    }

    if (order.status !== "pending") return J({ ok: false, error: "ORDER_NOT_PENDING" }, 409);
    const payment = impUid ? await getPortOneV1Payment(impUid) : await getPortOneV1PaymentForOrder(order.merchant_uid);
    const updated = await markOrderPaidFromPortOneV1(sb, order, payment);

    // Fire server-side Meta Conversions API Purchase event (deduplicated with browser Pixel via event_id = order.id)
    const payloadObj = (order.payment_payload && typeof order.payment_payload === "object" ? order.payment_payload : {}) as any;
    const attr = payloadObj.attribution && typeof payloadObj.attribution === "object" ? payloadObj.attribution : {};
    const forwardedFor = (req.headers.get("x-forwarded-for") || "").split(",")[0]?.trim() || null;
    await Promise.allSettled([
      sendMetaCapiPurchase({
        orderId: String(updated.id),
        amountKrw: Number(order.amount_krw || 0),
        productSlug: String(payloadObj.storefront_slug || payloadObj.product_slug || "saju-report"),
        productName: String(payloadObj.product_name || payloadObj.storefront_slug || "나의사주 리포트"),
        email: order.guest_email || payloadObj.member_email || null,
        clientIp: forwardedFor,
        userAgent: req.headers.get("user-agent"),
        sourceUrl: attr.landing_url || req.headers.get("referer") || "https://saju.projectn.xyz/",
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
        source: "complete",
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
          console.error("PAYMENT_COMPLETE_KICK_REPORT_FAILED", err);
        }
      });
    }

    return J({
      ok: true,
      status: updated.status,
      order_id: updated.id,
      guest_token: updated.guest_access_token,
    });
  } catch (e: any) {
    console.error("PAYMENT_COMPLETE_ERROR", e);
    const msg = e?.message || String(e);
    const status = msg.startsWith("PAYMENT_NOT_PAID") || msg.startsWith("PAYMENT_AMOUNT_MISMATCH") || msg.startsWith("MERCHANT_UID_MISMATCH") ? 409 : 500;
    await sendTelegramErrorAlert({
      area: "결제 검증 (/api/payment/complete)",
      errorMessage: msg,
    });
    return J({ ok: false, error: "PAYMENT_VERIFY_FAILED", detail: msg }, status);
  }
}
