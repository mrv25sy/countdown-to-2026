// Trust badges above the footer (store_settings.store_info_json).
import { useEffect, useState } from "react";
import { storeClient } from "@/lib/store-client";

export type StoreInfo = { hidden: boolean; items: { title: string; text: string }[] };
export const STORE_INFO_KEY = "store_info_json";
export const defaultStoreInfo: StoreInfo = {
  hidden: false,
  items: [
    { title: "Ships within 10–12 days", text: "To all Syrian governorates" },
    { title: "Quality checked", text: "Every piece inspected before shipping" },
    { title: "Direct Support", text: "Instant WhatsApp assistance anytime" },
  ],
};
export async function loadStoreInfo(): Promise<StoreInfo> {
  const { data } = await storeClient.from("store_settings").select("value").eq("key", STORE_INFO_KEY).maybeSingle();
  try { return data?.value ? { ...defaultStoreInfo, ...JSON.parse(data.value) } : defaultStoreInfo; } catch { return defaultStoreInfo; }
}
export function useStoreInfo() {
  const [v, setV] = useState<StoreInfo>(defaultStoreInfo);
  useEffect(() => { void loadStoreInfo().then(setV); }, []);
  return v;
}
