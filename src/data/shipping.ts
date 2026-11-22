// Shipping companies → governorate → city/area → branches. Defaults below; the dashboard (Admin → Shipping)
// saves an edited copy in store_settings.shipping_json which replaces these at runtime.
import { useEffect, useState } from "react";
import { storeClient } from "@/lib/store-client";

export const OTHER_BRANCH = "فرع آخر / تفاصيل إضافية";
export const SHIPPING_KEY = "shipping_json";

/** "on" = selectable, "off" = shown faded and not selectable, "hidden" = not shown. */
export type PlaceState = "on" | "off" | "hidden";
export type ShippingCompany = {
  id: string;
  name: string;
  active?: boolean; // false = company hidden from checkout
  branches: Record<string, Record<string, string[]>>;
  /** Keys: "Governorate" or "Governorate|Area". Missing = "on". */
  states?: Record<string, PlaceState>;
};

export const DEFAULT_COMPANIES: ShippingCompany[] = [
  {
    id: "qadmous",
    name: "القدموس",
    active: true,
    branches: {
      "Damascus": { "دمشق": ["الحمراء", "البرامكة", "الحريقة", "شارع بغداد"] },
      "Rif Dimashq": {
        "جرمانا": ["جرمانا"], "حرستا": ["حرستا"], "صحنايا": ["صحنايا"], "عرطوز": ["عرطوز"],
        "النبك": ["النبك"], "يبرود": ["يبرود"], "القطيفة": ["القطيفة"], "دير عطية": ["دير عطية"],
        "قطنا": ["قطنا"], "ضاحية الأسد": ["ضاحية الأسد"],
      },
      "Aleppo": { "حلب": ["الجميلية", "الفرقان"] },
      "Homs": { "حمص": ["الحضارة", "الزهراء"], "ريف حمص - شين": ["شين"], "ريف حمص - الحواش": ["الحواش"] },
      "Hama": { "حماة": ["الكراج", "ساحة العاصي"], "سلمية": ["سلمية"], "السقيلبية": ["السقيلبية"], "محردة": ["محردة"], "مصياف": ["مصياف"] },
      "Latakia": { "اللاذقية": ["العوينة", "شارع بغداد", "حي الزراعة", "الصليبة"], "جبلة": ["الملعب", "سخابة"] },
      "Tartus": {
        "طرطوس": ["بلدية المدينة", "الكراج القديم", "سوق الهال", "المنطقة الصناعية", "المنطار"],
        "مدينة القدموس": ["مدينة القدموس"], "بانياس": ["بانياس"], "الشيخ بدر": ["الشيخ بدر"],
      },
      "As-Suwayda": { "السويداء": ["ساحة تشرين"], "شهبا": ["شهبا"], "صلخد": ["صلخد"] },
      "Quneitra": { "القنيطرة": ["خان أرنبة", "مدينة البعث"] },
      "Deir ez-Zor": { "دير الزور": ["الفرع الرئيسي"] },
      "Al-Hasakah": { "الحسكة": ["وسط المدينة"], "القامشلي": ["شارع القوتلي"] },
      "Raqqa": { "الرقة": ["الفرع الرئيسي"] },
      "Idlib": { "إدلب": ["الفرع الرئيسي"] },
      "Daraa": { "درعا": ["حي القصور"], "الصنمين": ["الصنمين"] },
    },
  },
];

export const SHIPPING_COMPANIES: ShippingCompany[] = structuredClone(DEFAULT_COMPANIES);

let version = 0;
const subs = new Set<() => void>();
let loading: Promise<void> | null = null;
export function setShipping(list: ShippingCompany[]) {
  SHIPPING_COMPANIES.splice(0, SHIPPING_COMPANIES.length, ...list);
  version++; subs.forEach((f) => f());
}
export function loadShipping(force = false) {
  if (loading && !force) return loading;
  loading = (async () => {
    const { data } = await storeClient.from("store_settings").select("value").eq("key", SHIPPING_KEY).maybeSingle();
    try { if (data?.value) setShipping(JSON.parse(data.value) as ShippingCompany[]); } catch { /* keep defaults */ }
  })();
  return loading;
}
export async function saveShipping(list: ShippingCompany[]) {
  const { error } = await storeClient.from("store_settings").upsert({ key: SHIPPING_KEY, value: JSON.stringify(list), updated_at: new Date().toISOString() });
  if (!error) setShipping(structuredClone(list));
  return error?.message ?? "";
}
/** Re-render when shipping settings load or change. */
export function useShipping() {
  const [, set] = useState(version);
  useEffect(() => { const f = () => set(version); subs.add(f); void loadShipping(); return () => { subs.delete(f); }; }, []);
  return SHIPPING_COMPANIES;
}

const company = (id: string) => SHIPPING_COMPANIES.find((c) => c.id === id);
const govOf = (companyId: string, governorate: string) => company(companyId)?.branches[governorate] ?? {};

export const activeCompanies = () => SHIPPING_COMPANIES.filter((c) => c.active !== false);
/** State of a governorate (or of an area when given) for a company. */
export const placeState = (companyId: string, governorate: string, area?: string): PlaceState => {
  const s = company(companyId)?.states ?? {};
  const g = s[governorate] ?? "on";
  if (g !== "on" || !area) return g;
  return s[`${governorate}|${area}`] ?? "on";
};

/** Cities/areas inside a governorate that customers can see (includes faded ones). */
export const areasFor = (companyId: string, governorate: string) =>
  Object.keys(govOf(companyId, governorate)).filter((a) => placeState(companyId, governorate, a) !== "hidden");
/** Areas customers can actually pick. */
export const openAreasFor = (companyId: string, governorate: string) =>
  areasFor(companyId, governorate).filter((a) => placeState(companyId, governorate, a) === "on");

/** Branches inside an area, always ending with the "other" option. */
export const branchesFor = (companyId: string, governorate: string, area: string) => [...(govOf(companyId, governorate)[area] ?? []), OTHER_BRANCH];

export const companyName = (id: string) => company(id)?.name ?? id;
