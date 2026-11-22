// "Complete the fit" cart suggestions, managed from the dashboard (store_settings.suggestions_json).
import { useSyncExternalStore } from "react";
import { storeClient } from "@/lib/store-client";

export type Suggestion = {
  id: string;
  /** Show when any of these products is in the cart. */
  triggerIds: string[];
  /** The product suggested. */
  productId: string;
  title?: string;
  text?: string;
  /** Special price when added from the suggestion; empty = normal price. */
  price?: number | null;
  active: boolean;
};

export const suggestions: Suggestion[] = [];
const subs = new Set<() => void>();
let version = 0;
let loaded: Promise<void> | null = null;

export function setSuggestions(list: Suggestion[]) {
  suggestions.splice(0, suggestions.length, ...list);
  version++; subs.forEach((f) => f());
}

export function loadSuggestions() {
  loaded ??= (async () => {
    const { data } = await storeClient.from("store_settings").select("value").eq("key", "suggestions_json").maybeSingle();
    try { setSuggestions(data?.value ? (JSON.parse(String(data.value)) as Suggestion[]) : []); } catch { setSuggestions([]); }
  })();
  return loaded;
}

export async function saveSuggestions(list: Suggestion[]) {
  const { error } = await storeClient.from("store_settings").upsert({ key: "suggestions_json", value: JSON.stringify(list) }, { onConflict: "key" });
  if (!error) setSuggestions(list);
  return error?.message ?? null;
}

export const useSuggestionsVersion = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => version, () => 0);

/** First active suggestion triggered by the cart whose product isn't already in it. */
export function pickSuggestion(cartProductIds: string[]): Suggestion | undefined {
  return suggestions.find((s) => s.active && s.triggerIds.some((t) => cartProductIds.includes(t)) && !cartProductIds.includes(s.productId));
}
