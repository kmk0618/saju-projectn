"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://scmskjvhejnchhyufyfa.supabase.co";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable__aKUm_yLUXA1cS18gFuumA_J9lArQcD";

let cachedClient: SupabaseClient | null = null;

export function getBrowserSupabase(): SupabaseClient {
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_KEY);
  }
  return cachedClient;
}

export interface BirthProfileRow {
  id: string;
  user_id?: string;
  label: string;
  relationship: string;
  birth_year: number;
  birth_month: number;
  birth_day: number;
  birth_hour: number | null;
  birth_minute: number | null;
  unknown_time?: boolean;
  calendar_type: "solar" | "lunar" | "lunarLeap";
  gender: "남" | "여" | "male" | "female";
  region_name?: string | null;
  longitude?: number | null;
  is_primary?: boolean;
}

export interface PendingPortOnePayment {
  order_id: string;
  merchant_uid: string;
  guest_token: string;
  imp_uid?: string;
  approved?: boolean;
  created_at: string;
}

const PENDING_KEY = "saju_pending_portone_payment";

export function readPendingPayment(): PendingPortOnePayment | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as PendingPortOnePayment) : null;
  } catch {
    return null;
  }
}

export function writePendingPayment(data: PendingPortOnePayment | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!data) window.localStorage.removeItem(PENDING_KEY);
    else window.localStorage.setItem(PENDING_KEY, JSON.stringify(data));
  } catch {}
}

declare global {
  interface Window {
    IMP?: {
      init: (impCode: string) => void;
      request_pay: (
        params: Record<string, unknown>,
        callback: (rsp: { success?: boolean; imp_uid?: string; error_msg?: string }) => void
      ) => void;
    };
  }
}

let impPromise: Promise<void> | null = null;

export function ensurePortOneLoaded(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.IMP?.request_pay) return Promise.resolve();
  if (impPromise) return impPromise;

  impPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src*="cdn.iamport.kr/v1/iamport.js"]');
    if (existing) {
      const check = setInterval(() => {
        if (window.IMP?.request_pay) {
          clearInterval(check);
          resolve();
        }
      }, 100);
      setTimeout(() => {
        clearInterval(check);
        if (window.IMP?.request_pay) resolve();
        else reject(new Error("포트원 V1 결제 모듈 로드 시간 초과"));
      }, 8000);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdn.iamport.kr/v1/iamport.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("포트원 V1 결제 모듈을 불러오지 못했습니다."));
    document.head.appendChild(script);
  });
  return impPromise;
}
