import crypto from "node:crypto";

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

export interface MetaCapiPurchaseArgs {
  orderId: string;
  amountKrw: number;
  productSlug: string;
  productName?: string;
  email?: string | null;
  clientIp?: string | null;
  userAgent?: string | null;
  sourceUrl?: string | null;
  fbp?: string | null;
  fbc?: string | null;
}

export async function sendMetaCapiPurchase(args: MetaCapiPurchaseArgs): Promise<{ sent: boolean; reason?: string }> {
  const pixelId = String(process.env.NEXT_PUBLIC_META_PIXEL_ID || process.env.META_PIXEL_ID || "").trim();
  const accessToken = String(process.env.META_CAPI_ACCESS_TOKEN || "").trim();
  if (!pixelId || !accessToken) {
    return { sent: false, reason: "META_CAPI_NOT_CONFIGURED" };
  }

  const userData: Record<string, unknown> = {};
  if (args.email && args.email.includes("@")) {
    userData.em = [sha256Hex(args.email)];
  }
  if (args.clientIp) userData.client_ip_address = args.clientIp;
  if (args.userAgent) userData.client_user_agent = args.userAgent;
  if (args.fbp) userData.fbp = args.fbp;
  if (args.fbc) userData.fbc = args.fbc;

  const payload: Record<string, unknown> = {
    data: [
      {
        event_name: "Purchase",
        event_time: Math.floor(Date.now() / 1000),
        event_id: args.orderId,
        action_source: "website",
        event_source_url: args.sourceUrl || "https://saju.projectn.xyz/",
        user_data: userData,
        custom_data: {
          currency: "KRW",
          value: Number(args.amountKrw || 0),
          content_type: "product",
          content_ids: [args.productSlug || "saju-report"],
          content_name: args.productName || args.productSlug || "나의사주 리포트",
          order_id: args.orderId,
        },
      },
    ],
  };

  const testEventCode = String(process.env.META_CAPI_TEST_EVENT_CODE || "").trim();
  if (testEventCode) payload.test_event_code = testEventCode;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!resp.ok) {
      const txt = await resp.text().catch(() => "");
      console.error("[META_CAPI_PURCHASE_FAIL]", resp.status, txt.slice(0, 300));
      return { sent: false, reason: `HTTP_${resp.status}` };
    }
    return { sent: true };
  } catch (err) {
    console.error("[META_CAPI_PURCHASE_ERR]", err instanceof Error ? err.message : String(err));
    return { sent: false, reason: "NETWORK_ERROR" };
  } finally {
    clearTimeout(timer);
  }
}
