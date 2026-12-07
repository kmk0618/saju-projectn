"use client";

export interface MetaAttribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  fbclid?: string;
  fbp?: string;
  fbc?: string;
  landing_url?: string;
  captured_at?: string;
}

const STORAGE_KEY = "my_saju_meta_attribution_v1";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

function readCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.$?*|{}()[\]\\/+^]/g, "\\$&")}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

export function captureMetaAttribution(): MetaAttribution {
  if (typeof window === "undefined") return {};
  let prev: MetaAttribution = {};
  try {
    prev = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}") || {};
  } catch {
    prev = {};
  }

  const qs = new URLSearchParams(window.location.search);
  const utmKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"] as const;
  const next: MetaAttribution = { ...prev };
  let hasNewParams = false;

  for (const k of utmKeys) {
    const v = qs.get(k)?.trim();
    if (v) {
      next[k] = v.slice(0, 200);
      hasNewParams = true;
    }
  }

  const fbp = readCookie("_fbp");
  const fbcCookie = readCookie("_fbc");
  if (fbp) next.fbp = fbp;
  if (fbcCookie) {
    next.fbc = fbcCookie;
  } else if (next.fbclid && !next.fbc) {
    next.fbc = `fb.1.${Date.now()}.${next.fbclid}`;
  }

  if (hasNewParams || !next.landing_url) {
    next.landing_url = window.location.href.slice(0, 500);
    next.captured_at = new Date().toISOString();
  }

  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore private mode storage quota errors
  }
  return next;
}

export function getMetaAttribution(): MetaAttribution {
  return captureMetaAttribution();
}

export function trackMetaEvent(
  eventName: "PageView" | "ViewContent" | "Lead" | "AddToCart" | "InitiateCheckout" | "Purchase",
  params?: Record<string, unknown>,
  eventId?: string
) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  try {
    if (eventId) {
      window.fbq("track", eventName, params || {}, { eventID: eventId });
    } else if (params) {
      window.fbq("track", eventName, params);
    } else {
      window.fbq("track", eventName);
    }
  } catch {
    // never block UX on analytics error
  }
}

/** 표준 이벤트가 아닌 커스텀 이벤트 (예: CheckoutFail) — fbq("trackCustom") */
export function trackMetaCustom(eventName: string, params?: Record<string, unknown>) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  try {
    window.fbq("trackCustom", eventName, params || {});
  } catch {
    // never block UX on analytics error
  }
}
