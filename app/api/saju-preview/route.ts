import { NextResponse } from "next/server";
import { validateBirthInput } from "@/lib/birth-input";
import { calcLuckData } from "@/lib/saju-engine";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 });
    }
    const { input, calculation } = validateBirthInput(body.input || body);
    const luck = calcLuckData(calculation, 2027);

    let partnerCalculation = null;
    if (body.partner_input) {
      const p = validateBirthInput(body.partner_input);
      partnerCalculation = p.calculation;
    }

    return NextResponse.json({
      ok: true,
      input,
      calculation,
      luck,
      partnerCalculation,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, error: msg }, { status: 400 });
  }
}
