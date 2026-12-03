import { validateBirthInput, assertOwnedReference } from "@/lib/birth-input";
import { couponPricing } from "@/lib/coupon-pricing";
import { getReportCategoryConfig } from "@/lib/report-categories";
import { NextResponse } from "next/server";
import { getAdminSupabase, getPortOneV1PublicConfig } from "@/lib/portone";

export const runtime = "nodejs";
export const maxDuration = 30;

function J(data: any, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
  });
}

function validEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) return J({ ok: false, error: "INVALID_JSON" }, 400);

    const productSlug = String(body.product_slug || "").trim();
    if (!productSlug) return J({ ok: false, error: "PRODUCT_SLUG_REQUIRED" }, 400);

    const sb = getAdminSupabase();
    const authHeader = req.headers.get("authorization") || "";
    const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    let user: any = null;
    if (accessToken) {
      const { data, error } = await sb.auth.getUser(accessToken);
      if (error || !data?.user) return J({ ok: false, error: "INVALID_SESSION" }, 401);
      user = data.user;
    }

    const guestEmail = String(body.guest_email || "").trim().toLowerCase();
    if (!user && !validEmail(guestEmail)) {
      return J({ ok: false, error: "VALID_GUEST_EMAIL_REQUIRED" }, 400);
    }

    const { data: product, error: productError } = await sb
      .from("products")
      .select("id,slug,name,price_krw,report_type,is_active")
      .eq("slug", productSlug)
      .eq("is_active", true)
      .maybeSingle();

    if (productError) return J({ ok: false, error: "PRODUCT_LOOKUP_FAILED", detail: productError.message }, 500);
    if (!product) return J({ ok: false, error: "PRODUCT_NOT_FOUND" }, 404);

    let pricing;
    try { pricing = couponPricing(product, body.coupon_code); }
    catch (e: any) { return J({ ok: false, error: e.message }, e.message === "INVALID_PRODUCT_PRICE" ? 500 : 400); }
    const amount = pricing.amount_krw;

    // PortOne V1 accepts at most 40 characters. Preserve all UUID entropy.
    const merchantUid = `saju${crypto.randomUUID().replace(/-/g, "")}`;
    const input = body.input && typeof body.input === "object" ? { ...body.input } : {};
    const config = getReportCategoryConfig(product);
    try {
      validateBirthInput(input);
      await assertOwnedReference(sb, "birth_profiles", body.birth_profile_id, user?.id || null);
      await assertOwnedReference(sb, "questions", body.question_id, user?.id || null);
      await assertOwnedReference(sb, "birth_profiles", body.partner_profile_id, user?.id || null);
      if (config.requiresSecondProfile) {
        validateBirthInput(body.partner_input);
        if (body.birth_profile_id && body.birth_profile_id === body.partner_profile_id) throw new Error("PARTNER_PROFILE_MUST_DIFFER");
      }
    } catch (e: any) {
      return J({ ok: false, error: "INVALID_ORDER_INPUT", detail: e.message }, 400);
    }
    // The currently advertised new-year edition is fixed when the order is created.
    if (config.key === "new_year") input.target_year = 2027;
    const partnerProfileId = user ? (body.partner_profile_id || null) : null;
    const partnerInput = body.partner_input && typeof body.partner_input === "object" ? body.partner_input : null;
    const storefrontSlug = typeof body.storefront_slug === "string" ? body.storefront_slug.trim().slice(0, 80) : null;
    const attribution = body.attribution && typeof body.attribution === "object" ? body.attribution : null;

    const { data: order, error: orderError } = await sb
      .from("orders")
      .insert({
        user_id: user?.id || null,
        product_id: product.id,
        birth_profile_id: user ? (body.birth_profile_id || null) : null,
        question_id: user ? (body.question_id || null) : null,
        merchant_uid: merchantUid,
        pg_provider: "PORTONE_V1",
        pg_payment_id: null,
        amount_krw: amount,
        status: "pending",
        paid_at: null,
        guest_email: user ? null : guestEmail,
        payment_payload: {
          test_mode: false,
          merchant_uid: merchantUid,
          ...pricing,
          guest_input: input,
          partner_profile_id: partnerProfileId,
          partner_input: partnerInput,
          prepared_at: new Date().toISOString(),
          member_email: user?.email || null,
          product_slug: product.slug,
          product_name: product.name,
          storefront_slug: storefrontSlug || product.slug,
          attribution,
        },
      })
      .select("id,merchant_uid,amount_krw,status,guest_access_token,created_at")
      .single();

    if (orderError || !order) {
      return J({ ok: false, error: "ORDER_CREATE_FAILED", detail: orderError?.message || "NO_ORDER" }, 500);
    }

    const { impCode, channelKey } = getPortOneV1PublicConfig();

    return J({
      ok: true,
      order_id: order.id,
      merchant_uid: order.merchant_uid,
      amount_krw: order.amount_krw,
      discount_krw: pricing.discount_krw,
      listed_amount_krw: pricing.listed_amount_krw,
      guest_token: order.guest_access_token,
      product: { slug: product.slug, name: product.name, report_type: product.report_type },
      portone: { imp_code: impCode, channel_key: channelKey },
    });
  } catch (e: any) {
    console.error("PAYMENT_PREPARE_ERROR", e);
    return J({ ok: false, error: "SERVER_ERROR", detail: e?.message || String(e) }, 500);
  }
}
