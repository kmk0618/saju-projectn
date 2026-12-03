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
    timestamp: new Date().toISOString(),
  });
}
