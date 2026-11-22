// Client-side cart store, saved in localStorage. No backend.
import { useSyncExternalStore } from "react";
import { suggestions } from "@/data/suggestions";
import { bundles, finalPrice, getProduct, stockFor, type Product } from "@/data/products";

export type Piece = { productId: string; color: string; size: string };
export type CartLine = {
  key: string;
  kind: "single" | "bundle";
  bundleId?: string;
  pieces: Piece[];
  qty: number;
  unitPrice: number;
  /** Set when added from a "Complete the fit" suggestion at its special price. */
  suggestionId?: string;
};
export type Customer = { name: string; first: string; father: string; family: string; phone: string; governorate: string; address: string; notes: string; company: string; area: string; branch: string; shipDetails: string };

type State = { lines: CartLine[]; open: boolean; notices: string[]; restore: CartLine[] | null; ready: boolean };

const CART_KEY = "vice-cart";
const CUSTOMER_KEY = "vice-customer";
const RESTORE_KEY = "vice-cart-restore";
const RESTORE_MS = 5 * 60 * 1000;

let state: State = { lines: [], open: false, notices: [], restore: null, ready: false };
const listeners = new Set<() => void>();
const SERVER: State = state;

function set(patch: Partial<State>, persist = true) {
  state = { ...state, ...patch };
  if (persist && state.ready) localStorage.setItem(CART_KEY, JSON.stringify(state.lines));
  listeners.forEach((l) => l());
}

const available = (p?: Product) => !!p && p.inStock && !p.comingSoon;
const uid = () => Math.random().toString(36).slice(2, 10);

export function priceOf(line: Omit<CartLine, "unitPrice" | "key" | "qty">): number | null {
  if (line.suggestionId) {
    const sg = suggestions.find((x) => x.id === line.suggestionId && x.productId === line.pieces[0]?.productId);
    if (sg?.price != null) return sg.price;
  }
  if (line.kind === "bundle") return bundles.find((b) => b.id === line.bundleId)?.price ?? null;
  return (() => { const p = getProduct(line.pieces[0]?.productId ?? ""); return p ? finalPrice(p) : null; })();
}

function validate(lines: CartLine[]) {
  const notices: string[] = [];
  const out: CartLine[] = [];
  for (const l of lines) {
    const prods = l.pieces.map((pc) => getProduct(pc.productId));
    const name = l.kind === "bundle" ? bundles.find((b) => b.id === l.bundleId)?.name ?? "A bundle" : prods[0]?.name ?? "An item";
    const price = priceOf(l);
    if (price === null || prods.some((p) => !p)) { notices.push(`${name} is no longer available and was removed.`); continue; }
    if (prods.some((p) => !available(p))) { notices.push(`${name} is sold out and was removed.`); continue; }
    const pieces = l.pieces.map((pc, i) => {
      const p = prods[i]!;
      return {
        ...pc,
        color: p.colors.some((c) => c.name === pc.color) ? pc.color : p.colors[0]?.name ?? "",
        size: p.sizes.includes(pc.size) ? pc.size : p.sizes.length === 1 ? p.sizes[0] ?? "" : "",
      };
    });
    if (price !== l.unitPrice) notices.push(`The price of ${name} changed to $${price}.`);
    out.push({ ...l, pieces, unitPrice: price });
  }
  return { lines: out, notices };
}

export function initCart() {
  if (state.ready) return;
  let lines: CartLine[] = [];
  let restore: CartLine[] | null = null;
  try { lines = JSON.parse(localStorage.getItem(CART_KEY) || "[]"); } catch { lines = []; }
  try {
    const r = JSON.parse(localStorage.getItem(RESTORE_KEY) || "null");
    if (r && r.expires > Date.now()) restore = r.lines;
    else localStorage.removeItem(RESTORE_KEY);
  } catch { /* ignore */ }
  const v = validate(Array.isArray(lines) ? lines : []);
  state = { ...state, ready: true };
  set({ lines: v.lines, notices: v.notices, restore });
}

const defaultPiece = (p: Product, color?: string, size?: string): Piece => ({
  productId: p.id,
  color: color ?? p.colors[0]?.name ?? "",
  size: size ?? (p.sizes.length === 1 ? p.sizes[0] ?? "" : ""),
});

/** When the separate pieces of a bundle are all in the cart, swap them for the bundle at its price. */
export function autoBundle(lines: CartLine[], makeKey: () => string = uid): { lines: CartLine[]; merged: string[] } {
  let out = lines.map((l) => ({ ...l }));
  const merged: string[] = [];
  for (const b of bundles) {
    if (b.productIds.length < 2) continue;
    for (;;) {
      const used: CartLine[] = [];
      for (const id of b.productIds) {
        const l = out.find((x) => x.kind === "single" && !x.suggestionId && x.qty > 0 && x.pieces[0]?.productId === id && !used.includes(x));
        if (!l) break;
        used.push(l);
      }
      if (used.length !== b.productIds.length) break;
      used.forEach((l) => { l.qty -= 1; });
      out.push({ key: makeKey(), kind: "bundle", bundleId: b.id, pieces: used.map((l) => ({ ...l.pieces[0]! })), qty: 1, unitPrice: b.price });
      merged.push(b.name);
    }
    out = out.filter((l) => l.qty > 0);
  }
  return { lines: out, merged };
}

function addLine(line: Omit<CartLine, "key">) {
  const sig = JSON.stringify([line.kind, line.bundleId, line.pieces, line.suggestionId]);
  const existing = state.lines.find((l) => JSON.stringify([l.kind, l.bundleId, l.pieces, l.suggestionId]) === sig);
  const raw = existing
    ? state.lines.map((l) => (l === existing ? { ...l, qty: Math.min(10, l.qty + line.qty) } : l))
    : [...state.lines, { ...line, key: uid() }];
  const { lines, merged } = autoBundle(raw);
  set({ lines, open: true, notices: [...new Set(merged)].map((n) => `These items form the ${n} bundle — the bundle price was applied.`) });
}

export const cart = {
  addProduct(p: Product, opts: { color?: string | undefined; size?: string | undefined; qty?: number | undefined } = {}) {
    if (!available(p)) return;
    addLine({ kind: "single", pieces: [defaultPiece(p, opts.color, opts.size)], qty: opts.qty ?? 1, unitPrice: finalPrice(p) });
  },
  addBundle(bundleId: string, chosen?: { color?: string | undefined; size?: string | undefined }[]) {
    const b = bundles.find((x) => x.id === bundleId);
    if (!b) return;
    const prods = b.productIds.map(getProduct);
    if (prods.some((p) => !available(p))) return;
    addLine({ kind: "bundle", bundleId, pieces: prods.map((p, i) => defaultPiece(p!, chosen?.[i]?.color, chosen?.[i]?.size)), qty: 1, unitPrice: b.price });
  },
  addSuggestion(suggestionId: string, p: Product, opts: { color?: string | undefined; size?: string | undefined } = {}) {
    const sg = suggestions.find((x) => x.id === suggestionId);
    if (!sg || !available(p)) return;
    addLine({ kind: "single", suggestionId, pieces: [defaultPiece(p, opts.color, opts.size)], qty: 1, unitPrice: sg.price ?? finalPrice(p) });
  },
  setQty(key: string, qty: number) {
    const { lines, merged } = autoBundle(state.lines.map((l) => (l.key === key ? { ...l, qty: Math.max(1, Math.min(10, qty)) } : l)));
    set({ lines, notices: [...new Set(merged)].map((n) => `These items form the ${n} bundle — the bundle price was applied.`) });
  },
  setPiece(key: string, index: number, patch: Partial<Piece>) {
    set({ lines: state.lines.map((l) => (l.key === key ? { ...l, pieces: l.pieces.map((pc, i) => (i === index ? { ...pc, ...patch } : pc)) } : l)) });
  },
  remove(key: string) { set({ lines: state.lines.filter((l) => l.key !== key) }); },
  open() { set({ open: true }, false); },
  close() { set({ open: false, notices: [] }, false); },
  dismissNotices() { set({ notices: [] }, false); },
  clearAfterOrder() {
    const lines = state.lines;
    localStorage.setItem(RESTORE_KEY, JSON.stringify({ lines, expires: Date.now() + RESTORE_MS }));
    set({ lines: [], restore: lines });
  },
  restore() {
    if (!state.restore) return;
    localStorage.removeItem(RESTORE_KEY);
    const v = validate(state.restore);
    set({ lines: v.lines, notices: v.notices, restore: null, open: true });
  },
  dropRestore() { localStorage.removeItem(RESTORE_KEY); set({ restore: null }, false); },
};

export function useCart() {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => state,
    () => SERVER,
  );
}

/** Lines whose requested pieces exceed stock (counted per product+size across the cart). */
export function stockProblems(lines: CartLine[]): { name: string; size: string; want: number; left: number }[] {
  const want = new Map<string, number>();
  for (const l of lines) for (const pc of l.pieces) { const k = pc.productId + "|" + pc.size + "|" + (pc.color ?? ""); want.set(k, (want.get(k) ?? 0) + l.qty); }
  const out: { name: string; size: string; want: number; left: number }[] = [];
  for (const [k, n] of want) {
    const [id, size, color] = k.split("|") as [string, string, string];
    const p = getProduct(id); if (!p) continue;
    const left = stockFor(p, size, color || undefined);
    if (left != null && n > left) out.push({ name: p.name, size, want: n, left });
  }
  return out;
}

export const lineTotal = (l: CartLine) => l.unitPrice * l.qty;
export const cartCount = (lines: CartLine[]) => lines.reduce((s, l) => s + l.qty * l.pieces.length, 0);

export const emptyCustomer: Customer = { name: "", first: "", father: "", family: "", phone: "", governorate: "", address: "", notes: "", company: "qadmous", area: "", branch: "", shipDetails: "" };
export function loadCustomer(): Customer {
  try {
    const c = { ...emptyCustomer, ...JSON.parse(localStorage.getItem(CUSTOMER_KEY) || "{}") };
    return GOVERNORATES.includes(c.governorate) ? c : { ...c, governorate: "", area: "", branch: "" };
  } catch { return emptyCustomer; }
}
export function saveCustomer(c: Customer) { localStorage.setItem(CUSTOMER_KEY, JSON.stringify(c)); }

// Governorates offered at checkout.
export const GOVERNORATES = [
  "Damascus", "Rif Dimashq", "Aleppo", "Homs", "Hama", "Latakia", "Tartus", "Daraa",
  "Idlib", "As-Suwayda", "Quneitra", "Deir ez-Zor", "Raqqa", "Al-Hasakah",
];

/** Merge saved account cart lines into the current cart (no duplicates). */
export function mergeAccountCart(saved: CartLine[]) {
  if (!state.ready || !Array.isArray(saved) || saved.length === 0) return;
  const sig = (l: CartLine) => JSON.stringify([l.kind, l.bundleId, l.pieces, l.suggestionId]);
  const have = new Set(state.lines.map(sig));
  const extra = saved.filter((l) => !have.has(sig(l))).map((l) => ({ ...l, key: uid() }));
  if (!extra.length) return;
  const v = validate([...state.lines, ...extra]);
  set({ lines: v.lines, notices: v.notices });
}
export function subscribeCart(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb); }; }
export const cartLines = () => (state.ready ? state.lines : null);
