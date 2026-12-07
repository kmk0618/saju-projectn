import { NextResponse, after } from "next/server";
import { sendTelegramErrorAlert } from "@/lib/telegram-notify";
import { createClient } from "@supabase/supabase-js";
import { claimGeneration, releaseGeneration } from "@/lib/generation-lock";
import { claimDispatchedJob, enqueueReportJob, settleReportJob, type ReportJob } from "@/lib/report-jobs";
import { reportState } from "@/lib/report-state";
import { calcSaju, calcLuckData } from "@/lib/saju-engine";
import { type ReportSectionSpec } from "@/lib/report-spec";
import { getReportCategoryConfig, type ReportCategoryConfig } from "@/lib/report-categories";
import {
  buildPersonNarrativePrompt,
  buildRewritePrompt,
  buildSectionPrompt,
} from "@/lib/report-prompts";
import { validateGeneratedSection, validateCustomerFacingChildSection, auditCustomerFacingChildReport, type QualityCandidate } from "@/lib/report-quality";
import { validateCustomerFacingLifeSection, auditCustomerFacingLifeReport } from "@/lib/life/life-quality";
import { buildChildMeaningContext } from "@/lib/child/child-meaning-map";
import { CHILD_NARRATIVE_SCHEMA, buildChildNarrativePrompt } from "@/lib/child/child-narrative";
import { CHILD_SECTION_PLAN_SCHEMA, buildChildSectionPlanPrompt } from "@/lib/child/child-section-planner";
import { CHILD_SECTION_ITEM_SCHEMA, buildChildSectionGenerationPrompt } from "@/lib/child/child-section-generator";
import { validateChildSectionDepth, auditChildReportDepth } from "@/lib/child/child-quality";
import { buildCoupleFacts, combineCoupleContext } from "@/lib/couple/couple-facts";
import { buildCoupleMeaningContext } from "@/lib/couple/couple-meaning-map";
import { COUPLE_NARRATIVE_SCHEMA, buildCoupleNarrativePrompt } from "@/lib/couple/couple-narrative";
import { COUPLE_SECTION_PLAN_SCHEMA, buildCoupleSectionPlanPrompt } from "@/lib/couple/couple-section-planner";
import { COUPLE_SECTION_ITEM_SCHEMA, buildCoupleSectionGenerationPrompt } from "@/lib/couple/couple-section-generator";
import { validateCoupleSectionDepth, auditCoupleReportDepth, auditCoupleReportUniqueness } from "@/lib/couple/couple-quality";

export const runtime = "nodejs";
export const maxDuration = 300;

const PARALLEL_WORKERS = 12;
const ANTHROPIC_PARALLEL_WORKERS = 12;
const USE_TWO_STAGE_PLAN = process.env.REPORT_TWO_STAGE_PLAN === "1";
const OPENAI_TIMEOUT_MS = 75_000;
const ANTHROPIC_TIMEOUT_MS = 155_000;
const ANTHROPIC_PRO_TIMEOUT_MS = 160_000;
// 1단계 직접 생성(50~85초/섹션, S41~43 초장문 최대 ~140초) + 12워커 병렬로 1슬라이스당 18~24개 처리.
// 120초 cutoff + 최대 155초 = 275초 < 300초 제한 이내 안전 종료.
const WORK_START_CUTOFF_MS = 120_000;
const BACKGROUND_STALE_MS = 4 * 60 * 1000;
const DEFAULT_MODEL = process.env.OPENAI_REPORT_MODEL || "gpt-5.6-luna";
const CLAUDE_SONNET_MODEL = process.env.CLAUDE_SONNET_MODEL || "claude-sonnet-4-6";
const CLAUDE_HAIKU_MODEL = process.env.CLAUDE_HAIKU_MODEL || "claude-haiku-4-5-20251001";
const GEMINI_PRO_MODEL = process.env.GEMINI_PRO_MODEL || "gemini-2.5-pro";
const GEMINI_FLASH_MODEL = process.env.GEMINI_FLASH_MODEL || "gemini-2.5-flash";
const CURRENT_FLOW_YEAR = Number(process.env.REPORT_FLOW_YEAR || new Date().getFullYear());

function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("MISSING_SUPABASE_ENV");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function J(data: any, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

function toNumber(v: any, fallback: number | null = null) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeInput(raw: any) {
  const calendar = raw.calendar_type || raw.calendar || raw.cal || "solar";
  const genderRaw = raw.gender || raw.g || "";
  const gender = genderRaw === "male" || genderRaw === "남" ? "남" : genderRaw === "female" || genderRaw === "여" ? "여" : "";
  const regionName = raw.region_name || raw.regionName || raw.region_text || null;
  const longitude = toNumber(raw.longitude ?? raw.region, null);
  const timeUnknown = raw.unknown_time === true || raw.time_unknown === true || raw.unknown_time === "true";
  return {
    year: toNumber(raw.y ?? raw.year),
    month: toNumber(raw.m ?? raw.month),
    day: toNumber(raw.d ?? raw.day),
    hour: timeUnknown ? null : toNumber(raw.h ?? raw.hour),
    minute: timeUnknown ? 0 : (toNumber(raw.mi ?? raw.minute, 0) || 0),
    calendar_type: calendar,
    gender,
    time_unknown: timeUnknown,
    longitude,
    region_name: regionName,
    question: String(raw.question || "").trim(),
    category: String(raw.qcat || raw.category || "").trim(),
    report_theme: String(raw.report_theme || "").trim() || undefined,
  };
}

function currentDaeun(calc: any) {
  const currentAge = new Date().getFullYear() - Number(calc?.birth_solar?.year || 0);
  return (calc?.daeun || []).find((x: any) => currentAge >= x.age_start && currentAge <= x.age_end) || null;
}

function pillarText(p: any) {
  return p ? `${p.gan}${p.ji}` : "미확정";
}

function calcContext(calc: any, input: any) {
  const p = calc?.saju || {};
  const luck = calcLuckData(calc, CURRENT_FLOW_YEAR);
  return {
    identity: {
      birth_input: {
        year: input.year,
        month: input.month,
        day: input.day,
        hour: input.time_unknown ? null : input.hour,
        minute: input.time_unknown ? null : input.minute,
        calendar_type: input.calendar_type,
        gender: input.gender,
        region_name: input.region_name,
        time_unknown: input.time_unknown,
      },
      zodiac: calc.ddi,
    },
    pillars: {
      year: pillarText(p.year),
      month: pillarText(p.month),
      day: pillarText(p.day),
      hour: pillarText(p.hour),
      raw: p,
    },
    day_master: calc.ilgan,
    strength: calc.ilgan_strength,
    strength_pct: calc.strength_index?.pct,
    useful_god_candidates: calc.useful_god_candidates,
    five_elements: calc.ohaeng_distribution,
    strongest: calc.ohaeng_strongest,
    weakest: calc.ohaeng_weakest,
    lacking: calc.ohaeng_lacking,
    ten_gods: calc.sipseong_distribution,
    hidden_stems: calc.hidden_stems,
    twelve_stages: calc.twelve_stages,
    relations: calc.relations,
    sinsal: calc.sinsal,
    twelve_sinsal: calc.sibisinsal,
    daeun_direction: calc.daeun_direction,
    daeun: calc.daeun,
    current_daeun: currentDaeun(calc),
    annual_flow: luck.annual,
    monthly_flow: luck.monthly,
    current_flow: luck.current,
    birth_solar: calc.birth_solar,
    time_status: {
      time_unknown: input.time_unknown,
      birth_time: calc.birth_time,
    },
  };
}

function evidenceSubset(context: any, specs: ReportSectionSpec[], extras: any = {}) {
  const keys = new Set<string>();
  for (const spec of specs) for (const k of spec.evidence) keys.add(k);
  const out: any = {};
  for (const k of keys) {
    if (k in context) out[k] = context[k];
    else if (k in extras) out[k] = extras[k];
  }
  return out;
}

function extractOutputText(data: any) {
  if (typeof data?.output_text === "string" && data.output_text.trim()) return data.output_text.trim();
  const chunks: string[] = [];
  for (const item of data?.output || []) {
    for (const c of item?.content || []) if (typeof c?.text === "string") chunks.push(c.text);
  }
  return chunks.join("\n").trim();
}

type LlmTier = "pro" | "fast";

function resolveLlmProvider(): "anthropic" | "gemini" | "openai" {
  const forced = String(process.env.REPORT_LLM_PROVIDER || "").trim().toLowerCase();
  if (forced === "anthropic" || forced === "claude") return "anthropic";
  if (forced === "gemini" || forced === "google") return "gemini";
  if (forced === "openai") return "openai";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.GEMINI_API_KEY) return "gemini";
  return "openai";
}

function stripUnsupportedGeminiSchemaFields(node: any): any {
  if (Array.isArray(node)) return node.map(stripUnsupportedGeminiSchemaFields);
  if (!node || typeof node !== "object") return node;
  const out: any = {};
  for (const [k, v] of Object.entries(node)) {
    if (k === "additionalProperties" || k === "$schema") continue;
    out[k] = stripUnsupportedGeminiSchemaFields(v);
  }
  return out;
}

function stripAnthropicGrammarTraps(node: any): any {
  if (Array.isArray(node)) return node.map(stripAnthropicGrammarTraps);
  if (!node || typeof node !== "object") return node;
  const out: any = {};
  for (const [k, v] of Object.entries(node)) {
    // minItems/maxItems can trigger whitespace stall loops in constrained tool_use grammars
    // when prompt counts differ (e.g. S41 asks 8 scenarios while schema says maxItems:5).
    if (k === "minItems" || k === "maxItems") continue;
    out[k] = stripAnthropicGrammarTraps(v);
  }
  return out;
}

function coerceBySchema(val: any, schema: any): any {
  if (!schema || typeof schema !== "object") return val;
  if (schema.type === "array") {
    let arr = val;
    if (typeof arr === "string") {
      const trimmed = arr.trim();
      if (trimmed.startsWith("[")) {
        try { arr = JSON.parse(trimmed); } catch { arr = trimmed ? [trimmed] : []; }
      } else {
        arr = trimmed ? [trimmed] : [];
      }
    }
    if (!Array.isArray(arr)) arr = arr == null ? [] : [arr];
    return schema.items ? arr.map((item: any) => coerceBySchema(item, schema.items)) : arr;
  }
  if (schema.type === "object" && schema.properties) {
    let obj = val;
    if (typeof obj === "string") {
      try { obj = JSON.parse(obj); } catch { obj = {}; }
    }
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) obj = {};
    const out: any = { ...obj };
    for (const [k, propSchema] of Object.entries<any>(schema.properties)) {
      if (k in out) {
        out[k] = coerceBySchema(out[k], propSchema);
      } else if (propSchema?.type === "array") {
        out[k] = [];
      } else if (propSchema?.type === "string") {
        out[k] = "";
      }
    }
    return out;
  }
  if (schema.type === "string") {
    if (val == null) return "";
    return typeof val === "string" ? val : JSON.stringify(val);
  }
  if (schema.type === "integer" || schema.type === "number") {
    const n = Number(val);
    return Number.isFinite(n) ? n : 0;
  }
  return val;
}

function sanitizeJsonStringLiterals(src: string): string {
  // 문자열 리터럴 내부의 raw 줄바꿈/탭 및 이스케이프 안 된 큰따옴표를 안전하게 복구한다.
  let out = "";
  let inStr = false;
  let esc = false;
  const len = src.length;
  for (let i = 0; i < len; i++) {
    const ch = src[i];
    if (!inStr) {
      out += ch;
      if (ch === '"') inStr = true;
      continue;
    }
    if (esc) {
      out += ch;
      esc = false;
      continue;
    }
    if (ch === "\\") {
      out += ch;
      esc = true;
      continue;
    }
    if (ch === "\n") { out += "\\n"; continue; }
    if (ch === "\r") { out += "\\r"; continue; }
    if (ch === "\t") { out += "\\t"; continue; }
    if (ch === '"') {
      // 이 큰따옴표가 진짜 문자열 종료인지(뒤에 공백 후 , } ] : 중 하나가 오는지) 확인
      let j = i + 1;
      while (j < len && (src[j] === " " || src[j] === "\t" || src[j] === "\r" || src[j] === "\n")) j++;
      const next = j < len ? src[j] : "";
      if (next === "," || next === "}" || next === "]" || next === ":" || next === "") {
        inStr = false;
        out += '"';
      } else {
        out += '\\"';
      }
      continue;
    }
    out += ch;
  }
  return out.replace(/,\s*([}\]])/g, "$1");
}

function extractJsonObjectFromText(raw: string): any {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const tryParse = (s: string) => {
    try { return JSON.parse(s); } catch {}
    try { return JSON.parse(sanitizeJsonStringLiterals(s)); } catch {}
    return null;
  };
  const direct = tryParse(cleaned);
  if (direct !== null) return direct;
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    const sliced = tryParse(cleaned.slice(start, end + 1));
    if (sliced !== null) return sliced;
  }
  throw new Error("NO_JSON_OBJECT_FOUND");
}

async function anthropicJson(args: { system: string; user: string; schema: any; schemaName: string; maxTokens?: number; tier?: LlmTier }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("MISSING_ANTHROPIC_API_KEY");
  const model = args.tier === "pro" ? CLAUDE_SONNET_MODEL : CLAUDE_HAIKU_MODEL;
  const cleanSchema = stripAnthropicGrammarTraps(args.schema);
  const schemaInstruction = `\n\n[출력 형식 필수]\n설명·머리말·코드블록(\`\`\`) 없이, 반드시 아래 JSON Schema에 정확히 맞는 순수 JSON 객체 하나만 { 로 시작해 } 로 끝나게 출력하세요. JSON 문자열 안의 큰따옴표(")는 반드시 \\"로 이스케이프하거나 작은따옴표(')를 사용하고, 문자열 안에 생 줄바꿈을 넣지 마세요.\n${JSON.stringify(cleanSchema)}`;
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    args.tier === "pro" ? ANTHROPIC_PRO_TIMEOUT_MS : ANTHROPIC_TIMEOUT_MS
  );
  let resp: Response | null = null;
  const retryDelays = [2500, 5000, 9000, 14000];
  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model,
          stream: true,
          max_tokens: Math.min(Math.max(args.maxTokens || 10000, 4000), 24000),
          system: [
            { type: "text", text: args.system + schemaInstruction, cache_control: { type: "ephemeral" } },
          ],
          messages: [{ role: "user", content: args.user }],
        }),
        signal: controller.signal,
      });
    } catch (e: any) {
      clearTimeout(timeout);
      if (e?.name === "AbortError") throw new Error("ANTHROPIC_TIMEOUT");
      throw e;
    }
    if ((resp.status === 429 || resp.status === 529) && attempt < retryDelays.length) {
      await resp.text().catch(() => "");
      await new Promise((r) => setTimeout(r, retryDelays[attempt]));
      continue;
    }
    break;
  }

  if (!resp || !resp.ok) {
    clearTimeout(timeout);
    const errRaw = resp ? await resp.text().catch(() => "") : "NO_RESPONSE";
    throw new Error(`ANTHROPIC_${resp?.status || 500}:${errRaw.slice(0, 1200)}`);
  }

  let textBuf = "";
  let stopReason = "";
  try {
    const reader = resp.body?.getReader();
    if (!reader) throw new Error("ANTHROPIC_NO_STREAM_BODY");
    const decoder = new TextDecoder();
    let sseBuf = "";
    const processLine = (rawLine: string) => {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) return;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") return;
      let ev: any;
      try { ev = JSON.parse(payload); } catch { return; }
      if (ev?.type === "error") {
        throw new Error(`ANTHROPIC_STREAM_ERROR:${JSON.stringify(ev.error || ev).slice(0, 500)}`);
      }
      if (ev?.type === "message_delta" && ev?.delta?.stop_reason) {
        stopReason = String(ev.delta.stop_reason);
      }
      if (ev?.type === "content_block_delta" && ev?.delta?.type === "text_delta" && typeof ev.delta.text === "string") {
        textBuf += ev.delta.text;
      }
    };
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      sseBuf += decoder.decode(value, { stream: true });
      let nlIdx: number;
      while ((nlIdx = sseBuf.indexOf("\n")) !== -1) {
        processLine(sseBuf.slice(0, nlIdx));
        sseBuf = sseBuf.slice(nlIdx + 1);
      }
    }
    sseBuf += decoder.decode();
    if (sseBuf.trim()) {
      for (const rem of sseBuf.split("\n")) processLine(rem);
    }
  } catch (e: any) {
    if (e?.name === "AbortError") throw new Error("ANTHROPIC_TIMEOUT");
    throw e;
  } finally {
    clearTimeout(timeout);
  }

  if (textBuf.trim()) {
    try { return coerceBySchema(extractJsonObjectFromText(textBuf), args.schema); }
    catch { throw new Error(`ANTHROPIC_OUTPUT_PARSE_FAILED(stop=${stopReason},len=${textBuf.length}):${textBuf.slice(0, 180)}...${textBuf.slice(-180)}`); }
  }
  throw new Error(`ANTHROPIC_EMPTY_OUTPUT(stop=${stopReason})`);
}

async function geminiJson(args: { system: string; user: string; schema: any; schemaName: string; maxTokens?: number; tier?: LlmTier }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("MISSING_GEMINI_API_KEY");
  const model = args.tier === "pro" ? GEMINI_PRO_MODEL : GEMINI_FLASH_MODEL;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS);
  let resp: Response;
  try {
    resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: args.system }] },
        contents: [{ role: "user", parts: [{ text: args.user }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: stripUnsupportedGeminiSchemaFields(args.schema),
          maxOutputTokens: Math.min(args.maxTokens || 8192, 16000),
          temperature: 0.7,
        },
      }),
      signal: controller.signal,
    });
  } catch (e: any) {
    if (e?.name === "AbortError") throw new Error("GEMINI_TIMEOUT");
    throw e;
  } finally {
    clearTimeout(timeout);
  }

  const raw = await resp.text();
  if (!resp.ok) throw new Error(`GEMINI_${resp.status}:${raw.slice(0, 1200)}`);
  let data: any;
  try { data = JSON.parse(raw); } catch { throw new Error("GEMINI_RESPONSE_NOT_JSON"); }
  const out = data?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text || "").join("\n").trim() || "";
  if (!out) throw new Error("GEMINI_EMPTY_OUTPUT");
  try { return JSON.parse(out); } catch { throw new Error("GEMINI_OUTPUT_PARSE_FAILED:" + out.slice(0, 500)); }
}

async function openAIJson(args: { system: string; user: string; schema: any; schemaName: string; maxTokens?: number; tier?: LlmTier }) {
  const provider = resolveLlmProvider();
  if (provider === "anthropic") return anthropicJson(args);
  if (provider === "gemini") return geminiJson(args);

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("MISSING_OPENAI_API_KEY");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS);
  let resp: Response;
  try {
    resp = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      reasoning: { effort: "low" },
      input: [
        { role: "system", content: [{ type: "input_text", text: args.system }] },
        { role: "user", content: [{ type: "input_text", text: args.user }] },
      ],
      text: { format: { type: "json_schema", name: args.schemaName, strict: true, schema: args.schema } },
      max_output_tokens: args.maxTokens || 12000,
    }),
    signal: controller.signal,
  });
  } catch (e: any) {
    if (e?.name === "AbortError") throw new Error("OPENAI_TIMEOUT");
    throw e;
  } finally {
    clearTimeout(timeout);
  }

  const raw = await resp.text();
  if (!resp.ok) throw new Error(`OPENAI_${resp.status}:${raw.slice(0, 1200)}`);
  let data: any;
  try { data = JSON.parse(raw); } catch { throw new Error("OPENAI_RESPONSE_NOT_JSON"); }
  const out = extractOutputText(data);
  if (!out) throw new Error("OPENAI_EMPTY_OUTPUT");
  try { return JSON.parse(out); } catch { throw new Error("OPENAI_OUTPUT_PARSE_FAILED:" + out.slice(0, 500)); }
}

const sectionItemSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    section_no: { type: "integer" },
    opening_sentence: { type: "string" },
    content_html: { type: "string" },
    key_basis: { type: "array", items: { type: "string" } },
    life_scenes: { type: "array", items: { type: "string" } },
    risk: { type: "string" },
    action_point: { type: "string" },
    emphasis: { type: "string" },
    layout_type: { type: "string", enum: ["prose","prose_callout","table","comparison","timeline","checklist","strategy","qa","mixed"] },
    checklist: { type: "array", items: { type: "string" } },
    table_rows: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { label: { type: "string" }, value: { type: "string" } },
        required: ["label", "value"],
      },
    },
  },
  required: ["section_no","opening_sentence","content_html","key_basis","life_scenes","risk","action_point","emphasis","layout_type","checklist","table_rows"],
};

async function generateChildNarrative(calcCtx: any, meaningContext: any, question: string) {
  return openAIJson({
    system: "당신은 부모가 읽는 유료 자녀사주 심층 리포트의 서사 설계자입니다. 계산하지 말고 제공된 사실을 아이의 생활·감정·학습·관계 언어로 연결합니다.",
    user: buildChildNarrativePrompt({ calcContext: calcCtx, meaningContext, question }),
    schema: CHILD_NARRATIVE_SCHEMA,
    schemaName: "child_narrative_v2",
    maxTokens: 16000,
    tier: "pro",
  });
}

async function planChildSection(args: {
  spec: ReportSectionSpec;
  calcSubset: any;
  meaningContext: any;
  narrative: any;
  question: string;
  recentPlans: any[];
}) {
  return openAIJson({
    system: "당신은 자녀사주 해석 설계자입니다. 원시 사주값을 생활 장면과 부모 행동으로 변환하는 설계도만 만듭니다.",
    user: buildChildSectionPlanPrompt(args),
    schema: CHILD_SECTION_PLAN_SCHEMA,
    schemaName: `child_section_${args.spec.section_no}_plan`,
    maxTokens: 14000,
    tier: "fast",
  });
}

async function generateChildSection(args: {
  spec: ReportSectionSpec;
  plan: any;
  meaningContext?: any;
  calcSubset: any;
  narrative: any;
  question: string;
  recent: any[];
  previousCandidate?: any;
  issues?: string[];
}) {
  let prompt = buildChildSectionGenerationPrompt(args);
  if (args.previousCandidate) {
    prompt += `\n\n[이전 초안 — 아래 문제를 해결해 전면 재작성]\n실패 이유: ${(args.issues || []).join(", ")}\n${JSON.stringify(args.previousCandidate)}`;
  }
  const isProSection = [1, 43, 50].includes(args.spec.section_no);
  return openAIJson({
    system: "당신은 부모가 읽는 유료 자녀사주 심층 리포트의 전문 해설가입니다. 내부 제작과정은 숨기고, 실제 생활 장면과 부모 행동까지 깊게 연결합니다.",
    user: prompt,
    schema: CHILD_SECTION_ITEM_SCHEMA,
    schemaName: `child_section_${args.spec.section_no}_content`,
    maxTokens: 20000,
    tier: isProSection ? "pro" : "fast",
  });
}


async function generateCoupleNarrative(aCtx: any, bCtx: any, coupleFacts: any, meaningContext: any, question: string) {
  return openAIJson({
    system: "당신은 두 사람의 실제 만세력 계산값을 바탕으로 상호작용을 설계하는 유료 부부궁합 리포트 편집장입니다. 좋다/나쁘다 판정이 아니라 실제 관계 루프와 생활 전략을 만듭니다.",
    user: buildCoupleNarrativePrompt({ a: aCtx, b: bCtx, couple: coupleFacts, meaning: meaningContext, question }),
    schema: COUPLE_NARRATIVE_SCHEMA,
    schemaName: "couple_narrative_v2",
    maxTokens: 16000,
    tier: "pro",
  });
}

async function planCoupleSection(args: {
  spec: ReportSectionSpec;
  calcSubset: any;
  narrative: any;
  meaning: any;
  question: string;
  recentPlans: any[];
}) {
  return openAIJson({
    system: "당신은 커플·부부 궁합 SECTION의 관계 해석 설계자입니다. A와 B의 상호작용을 생활 장면과 복구 행동까지 내려 설계하되, 각 필드는 반드시 1~2줄 핵심 요약으로 짧게(전체 설계도 1,500자 이내) 작성합니다.",
    user: buildCoupleSectionPlanPrompt(args),
    schema: COUPLE_SECTION_PLAN_SCHEMA,
    schemaName: `couple_section_${args.spec.section_no}_plan`,
    maxTokens: 14000,
    tier: "fast",
  });
}

async function generateCoupleSection(args: {
  spec: ReportSectionSpec;
  plan: any;
  meaning?: any;
  calcSubset: any;
  narrative: any;
  question: string;
  recent: any[];
  previousCandidate?: any;
  issues?: string[];
}) {
  const isProSection = [1, 50].includes(args.spec.section_no);
  return openAIJson({
    system: "당신은 두 사람이 함께 읽는 유료 부부궁합 심층 리포트의 전문 해설가입니다. 한 사람 탓으로 몰지 않고 관계 상호작용, 실제 생활 장면, 복구 행동과 대화문까지 구체적으로 씁니다.",
    user: buildCoupleSectionGenerationPrompt(args),
    schema: COUPLE_SECTION_ITEM_SCHEMA,
    schemaName: `couple_section_${args.spec.section_no}_content`,
    maxTokens: 20000,
    tier: isProSection ? "pro" : "fast",
  });
}

async function generateNarrative(calcCtx: any, question: string, category: string, config: ReportCategoryConfig) {
  const schema = {
    type: "object",
    additionalProperties: false,
    properties: {
      core_thesis: { type: "string" },
      life_tensions: { type: "array", items: { type: "string" } },
      strengths: { type: "array", items: { type: "string" } },
      risks: { type: "array", items: { type: "string" } },
      leverage_points: { type: "array", items: { type: "string" } },
      chapter_theses: {
        type: "object",
        additionalProperties: false,
        properties: { "1": { type: "string" }, "2": { type: "string" }, "3": { type: "string" } },
        required: ["1", "2", "3"],
      },
      current_question_thesis: { type: "string" },
    },
    required: ["core_thesis","life_tensions","strengths","risks","leverage_points","chapter_theses","current_question_thesis"],
  };
  return openAIJson({
    system: "당신은 계산하지 않는 명리 리포트 편집장입니다. 제공된 사실값만 해석하되, 계산 자료를 읽어주는 말투가 아니라 고객에게 직접 설명하는 자연스러운 서사로 설계합니다. 데이터 출처·엔진·작성 과정을 절대 언급하지 않습니다.",
    user: buildPersonNarrativePrompt(calcCtx, question, category, config.title, config.focus),
    schema,
    schemaName: "person_narrative",
    maxTokens: 14000,
    tier: "pro",
  });
}

async function generateSectionBatch(args: {
  specs: ReportSectionSpec[];
  calcSubset: any;
  narrative: any;
  question: string;
  category: string;
  recent: any[];
  reportTitle?: string;
  reportFocus?: string;
}) {
  const schema = {
    type: "object",
    additionalProperties: false,
    properties: { sections: { type: "array", items: sectionItemSchema } },
    required: ["sections"],
  };
  const hasProSpec = args.specs.some((s) => [1, 24, 50].includes(s.section_no));
  const parsed = await openAIJson({
    system: "당신은 대한민국 유료 개인 사주책의 전문 해설가이자 편집자입니다. 계산하지 말고 확정된 사실값만 사용합니다. 고객에게는 자료가 제시·제공되었다고 설명하지 말고 사실과 해석을 직접 서술합니다. AQUA 수준의 정보 밀도와 편집 흐름을 따르되 문장을 복제하지 않습니다.",
    user: buildSectionPrompt(args),
    schema,
    schemaName: "saju_report_sections",
    maxTokens: 20000,
    tier: hasProSpec ? "pro" : "fast",
  });
  return Array.isArray(parsed?.sections) ? parsed.sections : [];
}

async function rewriteSection(args: {
  spec: ReportSectionSpec;
  calcSubset: any;
  narrative: any;
  question: string;
  candidate: any;
  issues: string[];
  recent: any[];
  reportTitle?: string;
  reportFocus?: string;
}) {
  const schema = { type: "object", additionalProperties: false, properties: sectionItemSchema.properties, required: sectionItemSchema.required };
  return openAIJson({
    system: "당신은 개인 사주 리포트 품질 편집자입니다. 사실값은 유지하고 반복·자료 낭독형 말투·내부 지시문·제3자 호칭을 제거해 고객용 직접 서술로 전면 재작성합니다.",
    user: buildRewritePrompt({
      spec: args.spec,
      calcSubset: args.calcSubset,
      narrative: args.narrative,
      question: args.question,
      previousCandidate: args.candidate,
      issues: args.issues,
      recent: args.recent,
    }),
    schema,
    schemaName: "saju_report_rewrite",
    maxTokens: 16000,
    tier: "fast",
  });
}

async function ensureInitialized(sb: any, order: any, input: any, config: ReportCategoryConfig) {
  let birthProfileId = order.birth_profile_id;
  let questionId = order.question_id;

  if (!input.year || !input.month || !input.day) throw new Error("BIRTH_DATE_MISSING");
  if (!input.gender) throw new Error("GENDER_MISSING");

  if (!birthProfileId) {
    const birthDate = `${String(input.year).padStart(4,"0")}-${String(input.month).padStart(2,"0")}-${String(input.day).padStart(2,"0")}`;
    const birthTime = input.time_unknown || input.hour === null ? null : `${String(input.hour).padStart(2,"0")}:${String(input.minute).padStart(2,"0")}:00`;
    const { data: bp, error } = await sb.from("birth_profiles").insert({
      user_id: order.user_id || null,
      label: order.user_id ? "본인" : "비회원 본인",
      relationship: "self",
      gender: input.gender === "남" ? "male" : "female",
      calendar_type: input.calendar_type === "solar" ? "solar" : "lunar",
      is_leap_month: input.calendar_type === "lunarLeap",
      birth_date: birthDate,
      birth_time: birthTime,
      time_unknown: input.time_unknown,
      birth_region: input.region_name,
      longitude: input.longitude,
      timezone: "Asia/Seoul",
      is_primary: false,
    }).select("id").single();
    if (error) throw new Error("BIRTH_PROFILE_CREATE_FAILED:" + error.message);
    birthProfileId = bp.id;
  }

  if (!questionId && input.question) {
    const { data: q, error } = await sb.from("questions").insert({
      user_id: order.user_id || null,
      birth_profile_id: birthProfileId,
      category: input.category || null,
      question_text: input.question,
      status: "submitted",
    }).select("id").single();
    if (error) throw new Error("QUESTION_CREATE_FAILED:" + error.message);
    questionId = q.id;
  }

  let { data: calcRow } = await sb.from("saju_calculations")
    .select("id,calculation_json")
    .eq("birth_profile_id", birthProfileId)
    .order("calculated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!calcRow) {
    const calculation = calcSaju(
      input.year,
      input.month,
      input.day,
      input.time_unknown ? null : input.hour,
      input.gender,
      input.calendar_type,
      input.minute,
      input.time_unknown ? null : input.longitude,
      !input.time_unknown,
      input.region_name,
    );
    const { data: c, error } = await sb.from("saju_calculations").insert({
      user_id: order.user_id || null,
      birth_profile_id: birthProfileId,
      engine_version: "manse-v3-deterministic",
      input_json: input,
      calculation_json: calculation,
      raw_time_candidate_json: calculation.raw_time_candidate || null,
      correction_policy: input.time_unknown ? "none" : "longitude+equation_of_time",
    }).select("id,calculation_json").single();
    if (error) {
      // Another request may have inserted the same deterministic calculation first.
      const { data: existing } = await sb.from("saju_calculations")
        .select("id,calculation_json")
        .eq("birth_profile_id", birthProfileId)
        .order("calculated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!existing) throw new Error("CALC_CREATE_FAILED:" + error.message);
      calcRow = existing;
    } else calcRow = c;
  }

  await sb.from("orders").update({ birth_profile_id: birthProfileId, question_id: questionId || null }).eq("id", order.id);

  let { data: report } = await sb.from("reports")
    .select("*").eq("order_id", order.id)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();

  if (!report) {
    const { data: r, error } = await sb.from("reports").insert({
      user_id: order.user_id || null,
      order_id: order.id,
      product_id: order.product_id,
      birth_profile_id: birthProfileId,
      calculation_id: calcRow.id,
      question_id: questionId || null,
      title: config.title,
      status: "generating",
      summary: input.question ? `질문: ${input.question}` : null,
      report_json: { report_category: config.key, report_slug: config.slug, report_subtitle: config.subtitle, total_sections: config.outline.length, completed_sections: 0, progress: 12, phase: "calculation_done", pdf_ready: false },
      generation_model: DEFAULT_MODEL,
      prompt_version: config.version,
    }).select("*").single();
    if (error) throw new Error("REPORT_CREATE_FAILED:" + error.message);
    report = r;
  }

  return { birthProfileId, questionId, calcRow, report };
}


function inputFromBirthProfile(profile: any) {
  const [year, month, day] = String(profile?.birth_date || "").split("-").map(Number);
  const time = profile?.birth_time ? String(profile.birth_time).slice(0,5).split(":").map(Number) : [];
  const gender = profile?.gender === "male" ? "남" : profile?.gender === "female" ? "여" : "";
  return {
    year, month, day,
    hour: profile?.time_unknown ? null : (Number.isFinite(time[0]) ? time[0] : null),
    minute: profile?.time_unknown ? 0 : (Number.isFinite(time[1]) ? time[1] : 0),
    calendar_type: profile?.calendar_type === "lunar" ? (profile?.is_leap_month ? "lunarLeap" : "lunar") : "solar",
    gender,
    time_unknown: !!profile?.time_unknown,
    longitude: toNumber(profile?.longitude, null),
    region_name: profile?.birth_region || null,
    question: "",
    category: "",
  };
}

async function ensurePartnerInitialized(sb: any, order: any, primaryProfileId: string, existingPartnerProfileId?: string | null) {
  const payload: any = order.payment_payload || {};
  let partnerProfileId = String(payload.partner_profile_id || existingPartnerProfileId || "").trim() || null;
  let partnerInput: any = null;

  if (partnerProfileId) {
    let q = sb.from("birth_profiles").select("*").eq("id", partnerProfileId);
    if (order.user_id) q = q.eq("user_id", order.user_id);
    const { data: profile, error } = await q.maybeSingle();
    if (error || !profile) throw new Error("PARTNER_PROFILE_NOT_FOUND");
    if (String(profile.id) === String(primaryProfileId)) throw new Error("PARTNER_PROFILE_MUST_DIFFER");
    partnerInput = inputFromBirthProfile(profile);
    if (!partnerInput.year || !partnerInput.month || !partnerInput.day) throw new Error("PARTNER_BIRTH_DATE_MISSING");
    if (!partnerInput.gender) throw new Error("PARTNER_GENDER_MISSING");
  } else {
    const rawPartner = payload.partner_input || payload.guest_input?.partner_input || payload.guest_input?.partner || null;
    partnerInput = normalizeInput(rawPartner || {});
    if (!partnerInput.year || !partnerInput.month || !partnerInput.day) throw new Error("PARTNER_BIRTH_DATE_MISSING");
    if (!partnerInput.gender) throw new Error("PARTNER_GENDER_MISSING");
    const birthDate = `${String(partnerInput.year).padStart(4,"0")}-${String(partnerInput.month).padStart(2,"0")}-${String(partnerInput.day).padStart(2,"0")}`;
    const birthTime = partnerInput.time_unknown || partnerInput.hour === null ? null : `${String(partnerInput.hour).padStart(2,"0")}:${String(partnerInput.minute).padStart(2,"0")}:00`;
    const { data: created, error } = await sb.from("birth_profiles").insert({
      user_id: order.user_id || null,
      label: "궁합 상대",
      relationship: "spouse",
      gender: partnerInput.gender === "남" ? "male" : "female",
      calendar_type: partnerInput.calendar_type === "solar" ? "solar" : "lunar",
      is_leap_month: partnerInput.calendar_type === "lunarLeap",
      birth_date: birthDate,
      birth_time: birthTime,
      time_unknown: partnerInput.time_unknown,
      birth_region: partnerInput.region_name,
      longitude: partnerInput.longitude,
      timezone: "Asia/Seoul",
      is_primary: false,
    }).select("id").single();
    if (error || !created) throw new Error("PARTNER_PROFILE_CREATE_FAILED:" + (error?.message || "NO_PROFILE"));
    partnerProfileId = created.id;
  }

  let { data: calcRow } = await sb.from("saju_calculations")
    .select("id,calculation_json")
    .eq("birth_profile_id", partnerProfileId)
    .order("calculated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!calcRow) {
    const calculation = calcSaju(
      partnerInput.year, partnerInput.month, partnerInput.day,
      partnerInput.time_unknown ? null : partnerInput.hour,
      partnerInput.gender, partnerInput.calendar_type, partnerInput.minute,
      partnerInput.time_unknown ? null : partnerInput.longitude,
      !partnerInput.time_unknown,
      partnerInput.region_name,
    );
    const { data: c, error } = await sb.from("saju_calculations").insert({
      user_id: order.user_id || null,
      birth_profile_id: partnerProfileId,
      engine_version: "manse-v3-deterministic",
      input_json: partnerInput,
      calculation_json: calculation,
      raw_time_candidate_json: calculation.raw_time_candidate || null,
      correction_policy: partnerInput.time_unknown ? "none" : "longitude+equation_of_time",
    }).select("id,calculation_json").single();
    if (error || !c) throw new Error("PARTNER_CALC_CREATE_FAILED:" + (error?.message || "NO_CALC"));
    calcRow = c;
  }
  return { partnerProfileId, partnerInput, calcRow };
}

async function resetLegacyReportIfNeeded(sb: any, report: any, config: ReportCategoryConfig) {
  if (report.prompt_version === config.version) return report;
  const oldJson: any = report.report_json || {};
  if (oldJson.pdf_storage_path) {
    await sb.storage.from("report-pdfs").remove([oldJson.pdf_storage_path]).catch(() => null);
  }
  await sb.from("report_sections").delete().eq("report_id", report.id);
  const resetJson = {
    ...oldJson,
    report_category: config.key,
    report_slug: config.slug,
    report_subtitle: config.subtitle,
    total_sections: config.outline.length,
    completed_sections: 0,
    progress: 12,
    phase: "calculation_done",
    pdf_ready: false,
    pdf_storage_path: null,
    pdf_size: null,
    pdf_generated_at: null,
    pdf_renderer_version: null,
    narrative: null,
    migrated_from: report.prompt_version || "legacy",
  };
  const { data: updated, error } = await sb.from("reports").update({
    status: "generating",
    generated_at: null,
    report_json: resetJson,
    generation_model: DEFAULT_MODEL,
    prompt_version: config.version,
    error_message: null,
  }).eq("id", report.id).select("*").single();
  if (error) throw new Error("REPORT_VERSION_RESET_FAILED:" + error.message);
  return updated;
}

function qualityCandidateFromRow(row: any): QualityCandidate {
  const j = row?.content_json || {};
  return {
    opening_sentence: j.opening_sentence || "",
    content_html: row?.content_html || j.content_html || "",
    key_basis: Array.isArray(j.key_basis) ? j.key_basis : [],
    life_scenes: Array.isArray(j.life_scenes) ? j.life_scenes : [],
    action_point: j.action_point || "",
  };
}


async function loadOrderForToken(sb: any, token: string) {
  const { data: order, error } = await sb
    .from("orders")
    .select("id,user_id,product_id,birth_profile_id,question_id,status,payment_payload,guest_access_token,products(slug,name,report_type)")
    .eq("guest_access_token", token)
    .maybeSingle();
  if (error || !order) throw new Error("ORDER_NOT_FOUND");
  if (order.status !== "paid") throw new Error("ORDER_NOT_PAID");
  return order;
}

async function loadOrderForId(sb: any, orderId: string) {
  const { data: order, error } = await sb
    .from("orders")
    .select("id,user_id,product_id,birth_profile_id,question_id,status,payment_payload,guest_access_token,products(slug,name,report_type)")
    .eq("id", orderId)
    .maybeSingle();
  if (error || !order) throw new Error("ORDER_NOT_FOUND");
  if (order.status !== "paid") throw new Error("ORDER_NOT_PAID");
  return order;
}

async function markReportJobCompleted(sb: any, orderId: string) {
  try {
    await sb
      .from("report_jobs")
      .update({
        status: "completed",
        last_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("order_id", orderId);
  } catch (e) {
    console.error("REPORT_JOB_COMPLETE_SYNC_FAILED", e);
  }
}

async function kickWorker(generateUrl: string, token: string, shardSections?: number[]) {
  try {
    const payload: any = { token, internal: true };
    if (Array.isArray(shardSections) && shardSections.length) {
      payload.shard_sections = shardSections;
    }
    const resp = await fetch(generateUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-report-worker": "1" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    if (!resp.ok) {
      const t = await resp.text().catch(() => "");
      console.error("REPORT_WORKER_KICK_HTTP_ERROR", resp.status, t.slice(0, 500));
    }
  } catch (e) {
    console.error("REPORT_WORKER_KICK_FAILED", e);
  }
}

async function saveAcceptedSection(sb: any, reportId: string, spec: ReportSectionSpec, content: any, rewriteCount: number, qualityIssues: string[], promptVersion: string) {
  const row = {
    report_id: reportId,
    section_no: spec.section_no,
    part_no: spec.part_no,
    part_title: spec.part_title,
    section_title: spec.section_title,
    content_html: content.content_html,
    content_json: {
      subtitle: content.subtitle || "",
      opening_sentence: content.opening_sentence || "",
      key_basis: Array.isArray(content.key_basis) ? content.key_basis : [],
      life_scenes: Array.isArray(content.life_scenes) ? content.life_scenes : [],
      parent_misreads: Array.isArray(content.parent_misreads) ? content.parent_misreads : [],
      parent_actions: Array.isArray(content.parent_actions) ? content.parent_actions : [],
      a_perspective: Array.isArray(content.a_perspective) ? content.a_perspective : [],
      b_perspective: Array.isArray(content.b_perspective) ? content.b_perspective : [],
      repair_actions: Array.isArray(content.repair_actions) ? content.repair_actions : [],
      scripts: Array.isArray(content.scripts) ? content.scripts : [],
      reframe: content.reframe || "",
      risk: content.risk || "",
      action_point: content.action_point || "",
      emphasis: content.emphasis || "",
      layout_type: content.layout_type || spec.layout_type,
      checklist: Array.isArray(content.checklist) ? content.checklist : [],
      table_rows: Array.isArray(content.table_rows) ? content.table_rows : [],
      quality_score: qualityIssues.length ? 0.78 : 0.96,
      quality_issues: qualityIssues,
      rewrite_count: rewriteCount,
      prompt_version: promptVersion,
    },
  };

  const { error: upsertError } = await sb.from("report_sections").upsert(row, { onConflict: "report_id,section_no" });
  if (!upsertError) return;

  await sb.from("report_sections").delete().eq("report_id", reportId).eq("section_no", spec.section_no);
  const { error: insertError } = await sb.from("report_sections").insert(row);
  if (insertError) throw new Error(`SECTION_${spec.section_no}_SAVE_FAILED:${insertError.message}`);
}


async function repairCoupleFinalAuditIfNeeded(
  sb:any,
  report:any,
  config:ReportCategoryConfig,
  narrative:any,
  currentJson:any,
) {
  if (config.key !== "couple") return { repaired:false, sections:[] as number[] };
  const { data: rows, error } = await sb
    .from("report_sections")
    .select("section_no,part_no,part_title,section_title,content_html,content_json")
    .eq("report_id", report.id)
    .gte("section_no", 1)
    .lte("section_no", config.outline.length)
    .order("section_no", { ascending:true });
  if (error) throw new Error("COUPLE_FINAL_AUDIT_LOAD_FAILED:" + error.message);
  if (!rows || rows.length < config.outline.length) return { repaired:false, sections:[] as number[] };

  const depth = auditCoupleReportDepth(rows as any[], config.outline, narrative);
  const uniq = auditCoupleReportUniqueness(rows as any[], config.outline);
  const failures = [...depth.failures, ...uniq.failures];
  if (!failures.length) return { repaired:false, sections:[] as number[] };

  const sectionNos = [...new Set(failures.map((x:any)=>Number(x.section_no||0)).filter((x:number)=>x>=1 && x<=config.outline.length))].sort((a,b)=>a-b);
  if (!sectionNos.length) {
    const detail=failures.map((x:any)=>`S${x.section_no}:${x.issues.join("+")}`).join("|").slice(0,2400);
    throw new Error(`COUPLE_FINAL_AUDIT_FAILED:${detail}`);
  }

  const { data: latestState } = await sb.from("reports").select("report_json").eq("id", report.id).maybeSingle();
  const baseJson = latestState?.report_json || currentJson || {};
  const round = Number(baseJson?.couple_final_repair_round || 0);
  if (round >= 3) {
    const detail=failures.map((x:any)=>`S${x.section_no}:${x.issues.join("+")}`).join("|").slice(0,2400);
    throw new Error(`COUPLE_FINAL_AUDIT_REPAIR_EXHAUSTED:${detail}`);
  }

  const { error: delError } = await sb.from("report_sections").delete().eq("report_id", report.id).in("section_no", sectionNos);
  if (delError) throw new Error("COUPLE_FINAL_AUDIT_DELETE_FAILED:" + delError.message);

  const issueMap = failures
    .filter((x:any)=>sectionNos.includes(Number(x.section_no)))
    .map((x:any)=>`S${x.section_no}:${x.issues.join("+")}`)
    .join("|")
    .slice(0,1800);

  const nextJson = {
    ...(baseJson || {}),
    phase:"writing",
    progress:90,
    pdf_ready:false,
    background_running:true,
    background_heartbeat_at:Date.now(),
    background_last_error:`COUPLE_FINAL_REPAIR_ROUND_${round+1}:${issueMap}`,
    couple_final_repair_round:round+1,
    couple_last_repaired_sections:sectionNos,
  };
  await sb.from("reports").update({ report_json:nextJson, error_message:null }).eq("id", report.id);
  return { repaired:true, sections:sectionNos };
}

async function sectionCount(sb: any, reportId: string, totalSections: number) {
  // 예전 레거시 섹션 데이터가 남아 있어도 현재 상품의 섹션 수만 진행률에 포함한다.
  const { count, error } = await sb.from("report_sections")
    .select("id", { count: "exact", head: true })
    .eq("report_id", reportId)
    .gte("section_no", 1)
    .lte("section_no", totalSections);
  if (error) throw new Error("SECTION_COUNT_FAILED:" + error.message);
  return Math.min(totalSections, count || 0);
}

async function updateProgressNow(sb: any, reportId: string, narrative: any, config: ReportCategoryConfig, extra: any = {}) {
  const totalSections = config.outline.length;
  const completed = await sectionCount(sb, reportId, totalSections);
  const { data: latest } = await sb.from("reports").select("report_json").eq("id", reportId).maybeSingle();
  const latestJson: any = latest?.report_json || {};
  const done = completed >= totalSections;
  const progress = done ? 97 : Math.min(95, Math.round(24 + (completed / totalSections) * 70));
  await sb.from("reports").update({
    status: "generating",
    report_json: {
      ...latestJson,
      ...extra,
      narrative,
      total_sections: totalSections,
      completed_sections: completed,
      progress,
      phase: done ? "pdf_queued" : "writing",
      pdf_ready: false,
      background_running: true,
      background_heartbeat_at: Date.now(),
    },
    generation_model: DEFAULT_MODEL,
    prompt_version: config.version,
  }).eq("id", reportId);
  return { completed, done, progress };
}

async function runGenerationSlice(
  token: string,
  requestUrl: string,
  opts?: { chainNext?: boolean; shardSections?: number[] }
) {
  const sb = admin();
  const generateUrl = new URL("/api/report/generate", requestUrl).toString();
  const pdfUrl = new URL(`/api/report/pdf?token=${encodeURIComponent(token)}`, requestUrl).toString();
  const startedAt = Date.now();
  const failures: string[] = [];
  const shardSet = Array.isArray(opts?.shardSections) && opts.shardSections.length
    ? new Set(opts.shardSections.map(Number))
    : null;
  const isShard = shardSet !== null;
  const chainNext = !isShard && opts?.chainNext !== false;
  let acceptedCount = 0;
  let heldOrder: any = null;
  let lease: any = null;
  let continueWork = false;

  try {
    const order = await loadOrderForToken(sb, token);
    if (!isShard) {
      lease = await claimGeneration(sb, order);
      if (!lease) return { busy: true };
      heldOrder = order;
    }

    const rawInput = (order.payment_payload as any)?.guest_input || {};
    const input = normalizeInput(rawInput);
    const config = getReportCategoryConfig(order.products, input);
    const init = await ensureInitialized(sb, order, input, config);
    let report = await resetLegacyReportIfNeeded(sb, init.report, config);
    let currentJson: any = report.report_json || {};

    if (report.status === "completed" && currentJson.pdf_storage_path && currentJson.pdf_ready !== false) {
      if (!isShard) await markReportJobCompleted(sb, order.id);
      return { ready: true };
    }

    const primaryCtx = calcContext(init.calcRow.calculation_json, input);
    let partnerInit: any = null;
    let partnerCtx: any = null;
    let coupleFacts: any = null;
    let generationCtx: any = primaryCtx;
    if (config.key === "couple") {
      partnerInit = await ensurePartnerInitialized(sb, order, init.birthProfileId, currentJson.partner_birth_profile_id || null);
      partnerCtx = calcContext(partnerInit.calcRow.calculation_json, partnerInit.partnerInput);
      coupleFacts = buildCoupleFacts(primaryCtx, partnerCtx);
      generationCtx = combineCoupleContext(primaryCtx, partnerCtx, coupleFacts);
      currentJson = {
        ...currentJson,
        partner_birth_profile_id: partnerInit.partnerProfileId,
        partner_calculation_id: partnerInit.calcRow.id,
        partner_input_snapshot: partnerInit.partnerInput,
      };
      await sb.from("reports").update({ report_json: currentJson }).eq("id", report.id);
    }
    const childMeaningContext = config.key === "child" ? buildChildMeaningContext(primaryCtx) : null;
    const coupleMeaningContext = config.key === "couple" ? buildCoupleMeaningContext(primaryCtx, partnerCtx, coupleFacts) : null;
    let narrative = currentJson.narrative;
    if (!narrative) {
      await sb.from("reports").update({
        report_json: {
          ...currentJson,
          phase: "core_analysis",
          progress: 18,
          total_sections: config.outline.length,
          completed_sections: 0,
          pdf_ready: false,
          background_running: true,
          background_heartbeat_at: Date.now(),
        },
      }).eq("id", report.id);
      let narrativeAttempt = 0;
      while (true) {
        if (config.key === "child") narrative = await generateChildNarrative(primaryCtx, childMeaningContext, input.question);
        else if (config.key === "couple") narrative = await generateCoupleNarrative(primaryCtx, partnerCtx, coupleFacts, coupleMeaningContext, input.question);
        else narrative = await generateNarrative(primaryCtx, input.question, input.category, config);

        if (config.key === "child") {
          const narrativeAudit = auditCustomerFacingChildReport([], narrative);
          const depthAudit = auditChildReportDepth([], config.outline, narrative);
          if (narrativeAudit.ok && depthAudit.ok) break;
          narrativeAttempt += 1;
          if (narrativeAttempt >= 4) {
            const detail = [...narrativeAudit.failures, ...depthAudit.failures].map((x) => x.issues.join("+")).join("|");
            throw new Error(`NARRATIVE_CUSTOMER_AUDIT_FAILED:${detail}`);
          }
          continue;
        }
        if (config.key === "life") {
          const narrativeAudit = auditCustomerFacingLifeReport([], narrative);
          if (narrativeAudit.ok) break;
          narrativeAttempt += 1;
          if (narrativeAttempt >= 4) {
            const detail = narrativeAudit.failures.map((x) => x.issues.join("+")).join("|");
            throw new Error(`LIFE_NARRATIVE_CUSTOMER_AUDIT_FAILED:${detail}`);
          }
          continue;
        }
        if (config.key === "couple") {
          const depthAudit = auditCoupleReportDepth([], config.outline, narrative);
          if (depthAudit.ok) break;
          narrativeAttempt += 1;
          if (narrativeAttempt >= 4) {
            const detail = depthAudit.failures.map((x) => x.issues.join("+")).join("|");
            throw new Error(`COUPLE_NARRATIVE_AUDIT_FAILED:${detail}`);
          }
          continue;
        }
        break;
      }
      const { data: latestAfterNarrative } = await sb.from("reports").select("report_json").eq("id", report.id).maybeSingle();
      currentJson = {
        ...(latestAfterNarrative?.report_json || currentJson),
        narrative,
        phase: "writing",
        progress: 22,
        background_running: true,
        background_heartbeat_at: Date.now(),
      };
      await sb.from("reports").update({ report_json: currentJson, generation_model: DEFAULT_MODEL, prompt_version: config.version }).eq("id", report.id);
      // 서사 생성에 45초 이상 썼으면 3샤드 팬아웃이 300초 풀 예산으로 출발하도록 즉시 새 슬라이스로 넘긴다.
      if (!isShard && (Date.now() - startedAt > 45_000)) {
        continueWork = true;
        return { ready: false };
      }
    }

    const { data: existingRows, error: existingError } = await sb
      .from("report_sections")
      .select("section_no,content_html,content_json")
      .eq("report_id", report.id)
      .gte("section_no", 1)
      .lte("section_no", config.outline.length)
      .order("section_no", { ascending: true });
    if (existingError) throw new Error("SECTION_LIST_FAILED:" + existingError.message);

    const existingNos = new Set((existingRows || []).map((x: any) => Number(x.section_no)));
    const allMissing = config.outline.filter((x) => !existingNos.has(x.section_no));

    if (!allMissing.length) {
      if (isShard) return { ready: false };
      const finalRepair = await repairCoupleFinalAuditIfNeeded(sb, report, config, narrative, currentJson);
      if (finalRepair.repaired) {
        continueWork = true;
        return { ready: false };
      }
      await updateProgressNow(sb, report.id, narrative, config, { background_last_error: null });
      const pdfResp = await fetch(pdfUrl, { cache: "no-store" });
      if (!pdfResp.ok) {
        const t = await pdfResp.text().catch(() => "");
        throw new Error(`PDF_${pdfResp.status}:${t.slice(0, 500)}`);
      }
      const { data: latest } = await sb.from("reports").select("report_json").eq("id", report.id).maybeSingle();
      await sb.from("reports").update({
        report_json: {
          ...(latest?.report_json || {}),
          background_running: false,
          background_finished_at: Date.now(),
          background_last_error: null,
        },
        error_message: null,
      }).eq("id", report.id);
      await markReportJobCompleted(sb, order.id);
      return { ready: true };
    }

    // 3샤드 동시 팬아웃: 대량 잔여(18개 이상) 시 3개 서버가 상호 배타적 구간을 동시에 병렬 생성
    let missing = allMissing;
    let fanoutActive = false;
    if (isShard && shardSet) {
      missing = allMissing.filter((x) => shardSet.has(x.section_no));
      if (!missing.length) return { ready: false };
    } else if (allMissing.length >= 18 && resolveLlmProvider() === "anthropic") {
      fanoutActive = true;
      const chunkSize = Math.ceil(allMissing.length / 3);
      const shard0 = allMissing.slice(0, chunkSize);
      const shard1Nos = allMissing.slice(chunkSize, chunkSize * 2).map((x) => x.section_no);
      const shard2Nos = allMissing.slice(chunkSize * 2).map((x) => x.section_no);
      missing = shard0;
      await Promise.all([
        shard1Nos.length ? kickWorker(generateUrl, token, shard1Nos) : Promise.resolve(),
        shard2Nos.length ? kickWorker(generateUrl, token, shard2Nos) : Promise.resolve(),
      ]);
    }

    const previousCandidates = (existingRows || []).map(qualityCandidateFromRow);
    const recentSummary = (existingRows || []).slice(-12).map((r: any) => ({
      section_no: r.section_no,
      opening_sentence: r.content_json?.opening_sentence || "",
      key_basis: r.content_json?.key_basis || [],
      action_point: r.content_json?.action_point || "",
    }));

    // 동시에 12개 슬롯을 유지한다. 하나가 끝나는 즉시 같은 worker가 다음 SECTION을 잡는다.
    // 가장 느린 SECTION 때문에 나머지 슬롯이 쉬는 기존 wave barrier를 제거한다.
    let cursor = 0;
    const recentChildPlans: any[] = [];
    const recentCouplePlans: any[] = config.key === "couple"
      ? (existingRows || []).slice(-20).map((r:any) => ({
          section_no:Number(r?.section_no||0),
          main_thesis:r?.content_json?.opening_sentence || "",
          daily_scenes:Array.isArray(r?.content_json?.life_scenes)?r.content_json.life_scenes:[],
          repair_actions:Array.isArray(r?.content_json?.repair_actions)?r.content_json.repair_actions:[],
          new_information:[],
          scene_domains_used:[],
        }))
      : [];
    let progressSerial: Promise<any> = Promise.resolve();

    const queueProgress = (extra: any = {}) => {
      progressSerial = progressSerial.then(() => updateProgressNow(sb, report.id, narrative, config, extra));
      return progressSerial;
    };

    const runOne = async (spec: ReportSectionSpec) => {
      const subset = evidenceSubset(generationCtx, [spec], {
        question: input.question,
        chapter1_summary: narrative?.chapter_theses?.["1"] || "",
        chapter2_summary: narrative?.chapter_theses?.["2"] || "",
        chapter2_material: narrative,
      });

      let candidate: any;
      let childPlan: any = null;
      let couplePlan: any = null;
      if (config.key === "child") {
        if (USE_TWO_STAGE_PLAN) {
          childPlan = await planChildSection({
            spec,
            calcSubset: subset,
            meaningContext: childMeaningContext,
            narrative,
            question: input.question,
            recentPlans: recentChildPlans,
          });
          recentChildPlans.push({
            section_no: spec.section_no,
            main_thesis: childPlan?.main_thesis || "",
            daily_scenes: (childPlan?.evidence_blocks || []).map((x:any) => x?.daily_scene).filter(Boolean),
            parent_actions: (childPlan?.evidence_blocks || []).map((x:any) => x?.parent_action).filter(Boolean),
          });
          if (recentChildPlans.length > 10) recentChildPlans.shift();
        }
        candidate = await generateChildSection({
          spec,
          plan: childPlan,
          meaningContext: childPlan ? undefined : childMeaningContext,
          calcSubset: subset,
          narrative,
          question: input.question,
          recent: recentSummary,
        });
      } else if (config.key === "couple") {
        if (USE_TWO_STAGE_PLAN) {
          couplePlan = await planCoupleSection({
            spec,
            calcSubset: subset,
            narrative,
            meaning: coupleMeaningContext,
            question: input.question,
            recentPlans: recentCouplePlans,
          });
          recentCouplePlans.push({
            section_no: spec.section_no,
            main_thesis: couplePlan?.main_thesis || "",
            daily_scenes: (couplePlan?.interaction_blocks || []).map((x:any) => x?.daily_scene).filter(Boolean),
            repair_actions: (couplePlan?.interaction_blocks || []).map((x:any) => x?.repair_action).filter(Boolean),
            new_information: couplePlan?.new_information || [],
            scene_domains_used: couplePlan?.scene_domains_used || [],
          });
          if (recentCouplePlans.length > 20) recentCouplePlans.shift();
        }
        candidate = await generateCoupleSection({
          spec,
          plan: couplePlan,
          meaning: couplePlan ? undefined : coupleMeaningContext,
          calcSubset: subset,
          narrative,
          question: input.question,
          recent: recentSummary,
        });
      } else {
        const generated = await generateSectionBatch({
          specs: [spec],
          calcSubset: subset,
          narrative,
          question: input.question,
          category: input.category,
          recent: recentSummary,
          reportTitle: config.title,
          reportFocus: config.focus,
        });
        candidate = (generated || []).find((g: any) => Number(g.section_no) === spec.section_no) || generated?.[0];
      }
      if (!candidate?.content_html) throw new Error(`MISSING_SECTION_${spec.section_no}`);

      const minimum = spec.target_chars[0];
      let validation = validateGeneratedSection({ candidate, minChars: minimum, previous: previousCandidates });
      let customerValidation = config.key === "child"
        ? validateCustomerFacingChildSection(candidate)
        : config.key === "life"
          ? validateCustomerFacingLifeSection(candidate)
          : { ok: true, issues: [] as string[] };
      let depthValidation = config.key === "child"
        ? validateChildSectionDepth({ spec, candidate, plan: childPlan })
        : config.key === "couple"
          ? validateCoupleSectionDepth({ spec, candidate, plan: couplePlan })
          : { ok: true, issues: [] as string[] };
      let rewriteCount = 0;

      const MAX_REWRITES = resolveLlmProvider() === "anthropic"
        ? 2
        : (config.key === "child" || config.key === "couple" || config.key === "life") ? 4 : 1;
      while ((!validation.ok || !customerValidation.ok || !depthValidation.ok) && rewriteCount < MAX_REWRITES && (Date.now() - startedAt < 175_000)) {
        const allIssues = [...validation.issues, ...customerValidation.issues, ...depthValidation.issues];
        if (config.key === "child") {
          // If the plan itself caused shallow output, rebuild it once before the final rewrite attempts.
          if (rewriteCount === 2) {
            childPlan = await planChildSection({
              spec,
              calcSubset: subset,
              meaningContext: childMeaningContext,
              narrative,
              question: input.question,
              recentPlans: recentChildPlans,
            });
          }
          candidate = await generateChildSection({
            spec,
            plan: childPlan,
            meaningContext: childPlan ? undefined : childMeaningContext,
            calcSubset: subset,
            narrative,
            question: input.question,
            recent: recentSummary,
            previousCandidate: candidate,
            issues: allIssues,
          });
        } else if (config.key === "couple") {
          if (rewriteCount === 2) {
            couplePlan = await planCoupleSection({
              spec,
              calcSubset: subset,
              narrative,
              meaning: coupleMeaningContext,
              question: input.question,
              recentPlans: recentCouplePlans,
            });
          }
          candidate = await generateCoupleSection({
            spec,
            plan: couplePlan,
            meaning: couplePlan ? undefined : coupleMeaningContext,
            calcSubset: subset,
            narrative,
            question: input.question,
            recent: recentSummary,
            previousCandidate: candidate,
            issues: allIssues,
          });
        } else {
          const rewritten = await rewriteSection({
            spec,
            calcSubset: subset,
            narrative,
            question: input.question,
            candidate,
            issues: allIssues,
            recent: recentSummary,
            reportTitle: config.title,
            reportFocus: config.focus,
          });
          if (!rewritten?.content_html) break;
          candidate = rewritten;
        }
        rewriteCount += 1;
        validation = validateGeneratedSection({ candidate, minChars: minimum, previous: previousCandidates });
        customerValidation = config.key === "child"
          ? validateCustomerFacingChildSection(candidate)
          : config.key === "life"
            ? validateCustomerFacingLifeSection(candidate)
            : { ok: true, issues: [] as string[] };
        depthValidation = config.key === "child"
          ? validateChildSectionDepth({ spec, candidate, plan: childPlan })
          : config.key === "couple"
            ? validateCoupleSectionDepth({ spec, candidate, plan: couplePlan })
            : { ok: true, issues: [] as string[] };
      }

      const fatalIssues = [
        ...validation.issues.filter((issue) => issue.startsWith("TOO_SHORT_") || issue === "NO_FACT_BASIS"),
        ...customerValidation.issues,
        ...depthValidation.issues,
      ];
      if (fatalIssues.length) throw new Error(`QUALITY_${spec.section_no}:${[...new Set(fatalIssues)].join(",")}`);

      await saveAcceptedSection(sb, report.id, spec, candidate, rewriteCount, [...validation.issues, ...depthValidation.issues], config.version);
      acceptedCount += 1;
      previousCandidates.push({
        opening_sentence: candidate.opening_sentence || "",
        content_html: candidate.content_html || "",
        key_basis: Array.isArray(candidate.key_basis) ? candidate.key_basis : [],
        life_scenes: Array.isArray(candidate.life_scenes) ? candidate.life_scenes : [],
        action_point: candidate.action_point || "",
      });
      recentSummary.push({
        section_no: spec.section_no,
        opening_sentence: candidate.opening_sentence || "",
        key_basis: Array.isArray(candidate.key_basis) ? candidate.key_basis : [],
        action_point: candidate.action_point || "",
      });
      if (recentSummary.length > 12) recentSummary.shift();

      await queueProgress({ background_last_error: null, last_completed_section: spec.section_no });
    };
    const worker = async (workerNo: number) => {
      while (true) {
        // Vercel 300초 제한에 걸리지 않도록 늦은 시점에는 새 SECTION을 시작하지 않는다.
        if (Date.now() - startedAt >= WORK_START_CUTOFF_MS) return;
        const index = cursor++;
        if (index >= missing.length) return;
        const spec = missing[index];
        try {
          await runOne(spec);
        } catch (e: any) {
          const msg = e?.message || String(e);
          // 출력 깨짐·빈 응답·시간 초과는 일시적이라 같은 슬라이스에서 한 번 바로 다시 쓴다(다음 디스패치까지 수 분 대기 방지).
          const transient = /ANTHROPIC_OUTPUT_PARSE_FAILED|ANTHROPIC_EMPTY_OUTPUT|ANTHROPIC_TIMEOUT|ANTHROPIC_STREAM_ERROR/.test(msg);
          if (transient && Date.now() - startedAt < WORK_START_CUTOFF_MS + 60_000) {
            try {
              await runOne(spec);
              continue;
            } catch (e2: any) {
              failures.push(`S${spec.section_no}/W${workerNo}:${e2?.message || String(e2)}`);
              continue;
            }
          }
          failures.push(`S${spec.section_no}/W${workerNo}:${msg}`);
          // 실패 SECTION 하나 때문에 worker 전체를 멈추지 않고 바로 다음 SECTION을 진행한다.
        }
      }
    };

    const effectiveWorkers = (isShard || fanoutActive)
      ? 8
      : (resolveLlmProvider() === "anthropic" ? ANTHROPIC_PARALLEL_WORKERS : PARALLEL_WORKERS);
    await Promise.all(Array.from({ length: Math.min(effectiveWorkers, missing.length) }, (_, i) => worker(i + 1)));
    await progressSerial;

    if (isShard) {
      // 샤드 워커는 자기 섹션 저장과 진행률 반영만 하고 조용히 종료한다(제어/PDF는 메인 슬라이스 단독 책임).
      await updateProgressNow(sb, report.id, narrative, config, {});
      return { ready: false };
    }

    // 팬아웃 실행 시 메인 샤드가 먼저 끝났다면 형제 샤드(1,2) 마무리를 최대 45초간 대기해 불필요한 추가 슬라이스를 줄인다.
    if (fanoutActive) {
      const waitUntil = Math.min(startedAt + 245_000, Date.now() + 45_000);
      while (Date.now() < waitUntil) {
        const cntNow = await sectionCount(sb, report.id, config.outline.length);
        if (cntNow >= config.outline.length) break;
        await new Promise((r) => setTimeout(r, 5000));
      }
    }

    const state = await updateProgressNow(sb, report.id, narrative, config, {
      last_slice_saved: acceptedCount,
      quality_failures: failures.slice(-10),
      background_last_error: failures.length ? failures.join(" | ").slice(0, 1200) : null,
    });

    if (state.done) {
      let finalRepair = await repairCoupleFinalAuditIfNeeded(sb, report, config, narrative, currentJson);
      // 마지막 점검에 걸린 섹션은 새 슬라이스로 넘기지 않고 시간이 남으면 여기서 바로 동시에 다시 쓴다(슬라이스 재시작·재초기화 시간 절약).
      while (finalRepair.repaired && Date.now() - startedAt < 180_000) {
        const specs = config.outline.filter((s) => finalRepair.sections.includes(s.section_no));
        await Promise.all(specs.map((spec) => runOne(spec).catch((e: any) => {
          failures.push(`S${spec.section_no}/FINAL:${e?.message || String(e)}`);
        })));
        await progressSerial;
        if (await sectionCount(sb, report.id, config.outline.length) < config.outline.length) break;
        finalRepair = await repairCoupleFinalAuditIfNeeded(sb, report, config, narrative, currentJson);
      }
      if (finalRepair.repaired || await sectionCount(sb, report.id, config.outline.length) < config.outline.length) {
        continueWork = true;
        return { ready: false };
      }
      const pdfResp = await fetch(pdfUrl, { cache: "no-store" });
      if (!pdfResp.ok) {
        const t = await pdfResp.text().catch(() => "");
        throw new Error(`PDF_${pdfResp.status}:${t.slice(0, 500)}`);
      }
      const { data: latest } = await sb.from("reports").select("report_json").eq("id", report.id).maybeSingle();
      await sb.from("reports").update({
        report_json: {
          ...(latest?.report_json || {}),
          background_running: false,
          background_finished_at: Date.now(),
          background_last_error: null,
        },
        error_message: null,
      }).eq("id", report.id);
      await markReportJobCompleted(sb, order.id);
      return { ready: true };
    }

    const noProgressCount = acceptedCount ? 0 : Number(currentJson.background_no_progress_count || 0) + 1;
    const { data: latest } = await sb.from("reports").select("report_json").eq("id", report.id).maybeSingle();
    await sb.from("reports").update({
      report_json: {
        ...(latest?.report_json || {}),
        background_running: noProgressCount < 6,
        background_heartbeat_at: Date.now(),
        background_no_progress_count: noProgressCount,
        background_last_error: failures.length ? failures.join(" | ").slice(0, 1200) : null,
      },
      error_message: noProgressCount >= 6 ? "연속 생성 실패로 자동 생성이 중단되었습니다. 다시 시작해 주세요." : null,
    }).eq("id", report.id);

    if (noProgressCount < 6) {
      // 다음 invocation은 즉시 202를 반환하고 자체 after()에서 다음 slice를 실행한다.
      // 락을 먼저 해제한 뒤 finally에서 kickWorker를 호출한다.
      continueWork = true;
    } else {
      await sendTelegramErrorAlert({
        area: "리포트 자동 생성 중단 (/api/report/generate)",
        orderId: String(order.id),
        errorMessage: failures.length ? failures.join(" | ") : "연속 6회 무진행으로 자동 생성 중단",
      });
    }
    return { ready: false };
  } catch (e: any) {
    console.error(isShard ? "REPORT_SHARD_SLICE_ERROR" : "REPORT_BACKGROUND_SLICE_ERROR", e);
    if (isShard) return { ready: false, error: e?.message || String(e) };
    await sendTelegramErrorAlert({
      area: "리포트 백그라운드 워커 (/api/report/generate)",
      errorMessage: e?.message || String(e),
      extra: `token=${token.slice(0, 8)}...`,
    });
    try {
      const order = await loadOrderForToken(sb, token);
      const { data: report } = await sb.from("reports").select("id,report_json").eq("order_id", order.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (report) {
        const j: any = report.report_json || {};
        await sb.from("reports").update({
          report_json: {
            ...j,
            background_running: false,
            background_heartbeat_at: Date.now(),
            background_last_error: e?.message || String(e),
          },
          error_message: (e?.message || String(e)).slice(0, 3000),
        }).eq("id", report.id);
      }
    } catch (inner) {
      console.error("REPORT_BACKGROUND_ERROR_SAVE_FAILED", inner);
    }
    if (!chainNext) throw e;
    return { ready: false, error: e?.message || String(e) };
  } finally {
    if (heldOrder && lease) {
      await releaseGeneration(sb, heldOrder.id, lease.id).catch((err) => {
        console.error("GENERATION_UNLOCK_ERROR", err);
      });
    }
    if (continueWork && chainNext) {
      await kickWorker(generateUrl, token);
    }
  }
}

async function runQueuedGeneration(job: ReportJob, token: string, requestUrl: string) {
  const sb = admin();
  let failure: string | undefined;
  let busy = false;
  try {
    const result = await runGenerationSlice(token, requestUrl, { chainNext: false });
    busy = result?.busy === true;
  } catch (e: any) {
    failure = e?.message || String(e);
  }
  const order = await loadOrderForToken(sb, token);
  const { data: report, error } = await sb.from("reports").select("*").eq("order_id", order.id)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error("REPORT_QUEUE_RESULT_LOOKUP_FAILED");
  const state = reportState(report, order.products);
  const permanent = /LEGACY_REPORT_REVIEW_REQUIRED|FINAL_AUDIT_REPAIR_EXHAUSTED|PDF_.*CONTENT_AUDIT_FAILED/.test(failure || "")
    || Number(report?.report_json?.background_no_progress_count) >= 6;
  const decision = await settleReportJob(sb, job, { ready: state.ready, error: failure, permanent, busy });
  if (report && !state.ready && !busy) {
    const j = report.report_json || {};
    const { error: saveError } = await sb.from("reports").update({
      error_message: decision.status === "failed"
        ? "자동 복구 횟수를 초과했습니다. 기존 내용은 보존되어 있습니다. 다시 시도하거나 고객센터로 문의해 주세요."
        : null,
      report_json: {
        ...j,
        background_running: decision.status === "queued",
        background_heartbeat_at: Date.now(),
        background_last_error: failure || j.background_last_error || null,
      },
    }).eq("id", report.id);
    if (saveError) console.error("REPORT_QUEUE_STATUS_SAVE_FAILED", saveError.message);
    if (decision.status === "queued" && !failure) {
      const generateUrl = new URL("/api/report/generate", requestUrl).toString();
      await kickWorker(generateUrl, token);
    }
  }
}

export async function POST(req: Request) {
  const sb = admin();
  try {
    const body = await req.json().catch(() => ({}));
    const dispatchId = String(body?.dispatch_id || "").trim();
    const orderId = String(body?.order_id || "").trim();
    const token = String(body?.token || "").trim();
    const internal = body?.internal === true;
    const background = body?.background === true;
    const retry = body?.retry === true;

    // 1) Supabase pg_cron 스케줄러(report_private.dispatch_reports)의 내구성 디스패치 처리
    if (dispatchId) {
      if (!/^[0-9a-fA-F-]{36}$/.test(dispatchId)) return J({ ok: false, error: "INVALID_DISPATCH" }, 403);
      let order: any = null;
      if (/^[0-9a-fA-F-]{36}$/.test(orderId)) {
        order = await loadOrderForId(sb, orderId);
      } else if (/^[0-9a-fA-F-]{36}$/.test(token)) {
        order = await loadOrderForToken(sb, token);
      } else {
        return J({ ok: false, error: "INVALID_DISPATCH_TARGET" }, 400);
      }
      if (!order.guest_access_token) return J({ ok: false, error: "ORDER_TOKEN_MISSING" }, 409);
      const job = await claimDispatchedJob(sb, order.id, dispatchId);
      if (!job) return J({ ok: false, error: "INVALID_DISPATCH" }, 403);
      after(async () => {
        await runQueuedGeneration(job, order.guest_access_token, req.url);
      });
      return J({ ok: true, status: "dispatched" }, 202);
    }

    if (!/^[0-9a-fA-F-]{36}$/.test(token)) return J({ ok: false, error: "INVALID_TOKEN" }, 400);

    if (internal) {
      if (req.headers.get("x-report-worker") !== "1") return J({ ok: false, error: "WORKER_ONLY" }, 403);
      const shardSections = Array.isArray(body?.shard_sections)
        ? body.shard_sections.map(Number).filter((n: number) => Number.isInteger(n) && n >= 1)
        : undefined;
      // 중요: 내부 체인/샤드 호출은 오래 일하지 않고 즉시 202를 반환한다.
      // 실제 병렬 작업은 이 invocation의 after()에서 실행되므로 부모 self-fetch가 자식 완료를 기다리지 않는다.
      after(async () => {
        await runGenerationSlice(token, req.url, {
          chainNext: !(shardSections && shardSections.length > 0),
          shardSections,
        });
      });
      return J({ ok: true, status: shardSections?.length ? "shard_accepted" : "worker_accepted" }, 202);
    }

    const order = await loadOrderForToken(sb, token);
    const rawInput = (order.payment_payload as any)?.guest_input || {};
    const input = normalizeInput(rawInput);
    const config = getReportCategoryConfig(order.products, input);
    const init = await ensureInitialized(sb, order, input, config);
    const report = await resetLegacyReportIfNeeded(sb, init.report, config);
    const currentJson: any = report.report_json || {};

    if (report.status === "completed" && currentJson.pdf_storage_path && currentJson.pdf_ready !== false) {
      await markReportJobCompleted(sb, order.id);
      return J({
        ok: true,
        status: "completed",
        progress: 100,
        completed_sections: config.outline.length,
        total_sections: config.outline.length,
        report_id: report.id,
        pdf_ready: true,
      });
    }

    const totalSections = config.outline.length;
    const completed = await sectionCount(sb, report.id, totalSections);
    const progress = Math.min(95, Math.max(Number(currentJson.progress || 12), Math.round(24 + (completed / totalSections) * 70)));

    if (background) {
      // report_jobs가 failed 상태여도 재시도 요청(retry)이면 큐를 복구해 guest-report 화면이 failed에 갇히지 않게 한다.
      await enqueueReportJob(sb, order.id, retry).catch((err) => {
        console.error("REPORT_JOB_ENQUEUE_SYNC_ERROR", err);
      });
      if (retry) {
        // manual_retries 한도에 걸렸더라도 강제 복구 가능하도록 failed → queued 보정
        await sb.from("report_jobs").update({
          status: "queued",
          failure_count: 0,
          last_error: null,
          next_attempt_at: new Date(Date.now() + 7 * 60_000).toISOString(),
          updated_at: new Date().toISOString(),
        }).eq("order_id", order.id).eq("status", "failed");
      }

      const heartbeatAt = Number(currentJson.background_heartbeat_at || currentJson.background_started_at || 0);
      const stillRunning = !retry && currentJson.background_running === true && (Date.now() - heartbeatAt) < BACKGROUND_STALE_MS;

      if (!stillRunning) {
        const nextJson = {
          ...currentJson,
          total_sections: config.outline.length,
          completed_sections: completed,
          progress,
          background_running: true,
          background_started_at: Date.now(),
          background_heartbeat_at: Date.now(),
          background_last_error: null,
          background_no_progress_count: 0,
        };
        await sb.from("reports").update({ report_json: nextJson, error_message: null }).eq("id", report.id);
        const generateUrl = new URL("/api/report/generate", req.url).toString();
        after(async () => {
          await kickWorker(generateUrl, token);
        });
      }

      return J({
        ok: true,
        status: stillRunning ? "background_running" : "background_started",
        progress,
        completed_sections: completed,
        total_sections: config.outline.length,
        report_id: report.id,
        pdf_ready: currentJson.pdf_ready === true,
      }, 202);
    }

    // 상태 조회 성격으로 POST가 들어와도 생성 자체는 브라우저가 담당하지 않는다.
    return J({
      ok: true,
      status: currentJson.pdf_ready === true ? "completed" : "generating",
      progress,
      completed_sections: completed,
      total_sections: config.outline.length,
      report_id: report.id,
      pdf_ready: currentJson.pdf_ready === true,
      phase: currentJson.phase || "writing",
    });
  } catch (e: any) {
    console.error("REPORT_GENERATE_ERROR", e);
    const code = e?.message === "ORDER_NOT_FOUND" ? 404 : e?.message === "ORDER_NOT_PAID" ? 409 : 500;
    if (code >= 500) {
      await sendTelegramErrorAlert({
        area: "리포트 생성 요청 (/api/report/generate)",
        errorMessage: e?.message || String(e),
      });
    }
    return J({ ok: false, error: "REPORT_GENERATION_FAILED", detail: e?.message || String(e) }, code);
  }
}

export async function GET() {
  return J({
    ok: true,
    route: "report/generate",
    mode: "durable-queue-3shard-fanout-v3",
    parallel_workers: PARALLEL_WORKERS,
    supported_categories: ["life-report", "child-report", "couple-compatibility", "parent-child-compatibility", "new-year"],
    model: DEFAULT_MODEL,
  });
}
