import { useEffect, useState } from "react";
import { storeClient } from "@/lib/store-client";

/** Moving top bar: texts + seconds for one full loop. Stored as JSON in store_settings. */
export type Ticker = { items: string[]; speed: number; hidden: boolean };
/** Promo popup managed from the dashboard. */
export type Popup = { enabled: boolean; eyebrow: string; headline: string; text: string; coupon: string; button: string; image: string; delay: number; position: PopupPos; autoOpen: boolean; side: "left" | "right"; size: PopupSize };
export type PopupSize = "sm" | "md" | "lg";
export type PopupPos = "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right";

export const TICKER_KEY = "ticker_json";
export const POPUP_KEY = "popup_json";

export const defaultTicker: Ticker = { items: ["Street calls, we answer", "Shipping to all Syrian governorates", "New drop is live"], speed: 28, hidden: false };
export const defaultPopup: Popup = { enabled: false, eyebrow: "You've got", headline: "10% OFF", text: "Use this code at checkout", coupon: "", button: "Shop now", image: "", delay: 3, position: "center", autoOpen: true, side: "left", size: "md" };

export async function loadExtras(): Promise<{ ticker: Ticker; popup: Popup }> {
  const { data } = await storeClient.from("store_settings").select("key,value").in("key", [TICKER_KEY, POPUP_KEY]);
  const m = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  let ticker = defaultTicker, popup = defaultPopup;
  try { if (m[TICKER_KEY]) ticker = { ...defaultTicker, ...JSON.parse(m[TICKER_KEY]) }; } catch { /* keep default */ }
  try { if (m[POPUP_KEY]) popup = { ...defaultPopup, ...JSON.parse(m[POPUP_KEY]) }; } catch { /* keep default */ }
  return { ticker, popup };
}

export async function saveExtra(key: string, value: unknown) {
  const { error } = await storeClient.from("store_settings").upsert({ key, value: JSON.stringify(value), updated_at: new Date().toISOString() });
  return error?.message ?? null;
}

export function useExtras() {
  const [s, setS] = useState<{ ticker: Ticker; popup: Popup; ready: boolean }>({ ticker: defaultTicker, popup: defaultPopup, ready: false });
  useEffect(() => {
    let off = false;
    loadExtras().then((v) => { if (!off) setS({ ...v, ready: true }); }).catch(() => {});
    return () => { off = true; };
  }, []);
  return s;
}
