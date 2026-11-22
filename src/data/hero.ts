// Homepage top section settings (store_settings.hero_json). "default" = the built-in logo + headline.
import { useSyncExternalStore } from "react";
import { storeClient } from "@/lib/store-client";

export type HeroSettings = {
  mode: "default" | "image" | "video";
  url: string;
  mobileUrl?: string;
  headline: string;
  subtext: string;
  overlay: number; // 0-80 darkness %
  logoMode?: "default" | "image" | "video" | "none";
  logoUrl?: string;
  logoSize?: number; // px height
};
export const HERO_DEFAULT: HeroSettings = { mode: "default", url: "", headline: "Street calls,\nwe answer", subtext: "", overlay: 40 };

let current: HeroSettings = HERO_DEFAULT;
let version = 0;
const subs = new Set<() => void>();
const emit = () => { version++; subs.forEach((f) => f()); };
export const getHero = () => current;
export function useHero() {
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version, () => 0);
  return current;
}
let loading: Promise<void> | null = null;
export function loadHero(force = false) {
  if (loading && !force) return loading;
  loading = (async () => {
    const { data } = await storeClient.from("store_settings").select("value").eq("key", "hero_json").maybeSingle();
    try { current = data?.value ? { ...HERO_DEFAULT, ...JSON.parse(data.value) } : HERO_DEFAULT; } catch { current = HERO_DEFAULT; }
    emit();
  })();
  return loading;
}
export async function saveHero(h: HeroSettings) {
  const { error } = await storeClient.from("store_settings").upsert({ key: "hero_json", value: JSON.stringify(h), updated_at: new Date().toISOString() });
  if (!error) { current = h; emit(); }
  return error?.message ?? "";
}
