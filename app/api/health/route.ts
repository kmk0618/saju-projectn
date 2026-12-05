import { getEmailProviderName, isEmailNotifyConfigured } from "@/lib/email-notify";

export async function GET() {
  const forced = String(process.env.REPORT_LLM_PROVIDER || "").trim().toLowerCase();
  const llm_provider =
    forced === "anthropic" || forced === "claude"
      ? "anthropic"
      : forced === "gemini" || forced === "google"
        ? "gemini"
        : forced === "openai"
          ? "openai"
          : process.env.ANTHROPIC_API_KEY
            ? "anthropic"
            : process.env.GEMINI_API_KEY
              ? "gemini"
              : "openai";
  return Response.json({
    ok: true,
    service: "my-saju",
    llm_provider,
    meta_pixel_configured: Boolean((process.env.NEXT_PUBLIC_META_PIXEL_ID || "").trim()),
    meta_capi_configured: Boolean((process.env.META_CAPI_ACCESS_TOKEN || "").trim()),
    meta_domain_verified_tag: Boolean((process.env.NEXT_PUBLIC_META_DOMAIN_VERIFICATION || "").trim()),
    telegram_alert_configured: Boolean((process.env.TELEGRAM_BOT_TOKEN || "").trim() && (process.env.TELEGRAM_CHAT_ID || "").trim()),
    email_notify_configured: isEmailNotifyConfigured(),
    email_provider: getEmailProviderName(),
    timestamp: new Date().toISOString(),
  });
}
