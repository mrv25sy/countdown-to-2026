import { HeroTab } from "@/components/admin/HeroTab";
import { PromoTab } from "@/components/admin/PromoTab";
import { ColorsEditor } from "@/components/admin/ColorsEditor";
import { PaymentTab } from "@/components/admin/PaymentTab";
import { ReceiptsTab } from "@/components/admin/ReceiptsTab";
import type { Color } from "@/data/products";
import { ADMIN_EMAIL } from "@/config";
const ADMIN_EMAILS = [ADMIN_EMAIL];
const toLoginEmail = (v: string) => v.trim().toLowerCase();
import { ORDER_STATUSES, StatusBadge } from "@/lib/order-status";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/store-client";
import { imageName, loadCatalog, resolveImage, withImageName } from "@/data/products";
import { DropsTab, SectionsTab, BannersTab, InstagramTab, CategoryOrderEditor } from "@/components/admin/ContentTabs";
import { NavigationTab } from "@/components/admin/NavigationTab";
import { ShippingTab } from "@/components/admin/ShippingTab";
import { BroadcastTab } from "@/components/admin/BroadcastTab";
import { CustomersTab } from "@/components/admin/CustomersTab";
import { CouponsTab } from "@/components/admin/CouponsTab";
import { SuggestionsTab } from "@/components/admin/SuggestionsTab";
import { AnalyticsTab } from "@/components/admin/AnalyticsTab";
import { SizeGuidesTab } from "@/components/admin/SizeGuidesTab";
import { ThemeToggle } from "@/components/site/ThemeToggle";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Admin — Vice" },
      { name: "description", content: "Vice store admin: manage designs, bundles and orders." },
      { property: "og:title", content: "Admin — Vice" },
      { property: "og:description", content: "Vice store admin dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const input = "h-11 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary";
const label = "nav-link mb-1 block";

function AdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setIsAdmin(null); return; }
    if (!ADMIN_EMAILS.includes((session.user.email ?? "").toLowerCase())) { setIsAdmin(false); return; }
    supabase.rpc("has_role", { _user_id: session.user.id, _role: "admin" }).then(({ data }) => setIsAdmin(!!data));
  }, [session]);

  if (!ready) return <Shell><p className="text-sm text-muted-foreground">Loading…</p></Shell>;
  if (!session) return <Shell><Login /></Shell>;
  if (isAdmin === null) return <Shell><p className="text-sm text-muted-foreground">Checking access…</p></Shell>;
  if (!isAdmin) return (
    <Shell>
      <p className="text-sm">This account ({session.user.email}) is not the store admin.</p>
      <button className="btn btn-ghost mt-4" onClick={() => supabase.auth.signOut()}>Sign out</button>
    </Shell>
  );
  return <Dashboard email={session.user.email ?? ""} />;
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-5 py-20">
      <h1 className="mb-8 font-display text-4xl font-semibold uppercase">Admin</h1>
      {children}
    </div>
  );
}

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg("");
    const loginEmail = toLoginEmail(email);
    if (!ADMIN_EMAILS.includes(loginEmail)) { setMsg("Access denied: this portal is only for the store owner."); setBusy(false); return; }
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
    if (error) setMsg("Wrong email or password.");
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="glass space-y-4 border border-border p-6">
      <div><label className={label}>Email or code</label><input className={input} type="text" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div><label className={label}>Password</label><input className={input} type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      {msg && <p className="text-sm text-primary">{msg}</p>}
      <button disabled={busy} className="btn btn-primary w-full">Sign in</button>
    </form>
  );
}

type ProductRow = {
  stock?: number | null;
  size_stock?: Record<string, number> | null;
  id: string; name: string; price: number; images: string[]; colors: Color[]; sizes: string[];
  category: string; type: string; drop_name: string | null; in_stock: boolean; coming_soon: boolean; badge: string | null; sort: number;
  description: string | null; details: { label: string; value: string }[]; sale_price: number | null;
};
type BundleRow = { id: string; name: string; product_ids: string[]; price: number; sort: number };
type OrderRow = { id: string; order_code: string; name: string; phone: string; governorate: string; address: string; notes: string | null; items: unknown; total: number; status: string; created_at: string };

function Dashboard({ email }: { email: string }) {
  const [tab, setTab] = useState<"analytics" | "products" | "bundles" | "orders" | "drops" | "sections" | "navigation" | "shipping" | "banners" | "instagram" | "inbox" | "customers" | "coupons" | "suggestions" | "hero" | "sizes" | "payment" | "promo" | "receipts">("orders");
  const [rk, setRk] = useState(0);
  return (
    <div className="mx-auto w-full max-w-6xl overflow-x-hidden px-4 py-8 sm:px-5 sm:py-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold uppercase sm:text-4xl">Admin</h1>
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-4">
          <span className="w-full truncate text-xs text-muted-foreground sm:w-auto">{email}</span>
          <ThemeToggle />
          <button className="btn btn-primary h-9" onClick={async () => { await loadCatalog(true); setRk((k) => k + 1); }}>↻ Refresh</button>
          <button className="btn btn-ghost h-9" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </div>
      <div className="mb-6 sm:hidden">
        <label className={label}>Section</label>
        <select value={tab} onChange={(e) => setTab(e.target.value as typeof tab)} className="h-12 w-full border border-border bg-background px-3 text-sm font-semibold uppercase outline-none focus:border-primary">
          {(["analytics", "orders", "receipts", "customers", "coupons", "suggestions", "hero", "products", "drops", "bundles", "sections", "navigation", "shipping", "banners", "sizes", "payment", "promo", "instagram", "inbox"] as const).map((t) => (
            <option key={t} value={t}>{t === "products" ? "Designs" : t === "inbox" ? "Messages" : t === "sizes" ? "Size guides" : t === "promo" ? "Top bar & popup" : t === "hero" ? "Top of homepage" : t.charAt(0).toUpperCase() + t.slice(1)}</option>
          ))}
        </select>
      </div>
      <div className="mb-8 hidden gap-2 overflow-x-auto border-b border-border sm:flex">
        {(["analytics", "orders", "receipts", "customers", "coupons", "suggestions", "hero", "products", "drops", "bundles", "sections", "navigation", "shipping", "banners", "sizes", "payment", "promo", "instagram", "inbox"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`nav-link -mb-px whitespace-nowrap border-b-2 px-4 py-3 ${tab === t ? "border-primary text-foreground" : "border-transparent"}`}>{t === "products" ? "Designs" : t === "inbox" ? "Messages" : t === "sizes" ? "Size guides" : t === "promo" ? "Top bar & popup" : t === "hero" ? "Top of homepage" : t}</button>
        ))}
      </div>
      {tab === "products" && <ProductsTab key={rk} />}
      {tab === "bundles" && <BundlesTab key={rk} />}
      {tab === "orders" && <OrdersTab key={rk} />}
      {tab === "analytics" && <AnalyticsTab key={rk} />}
      {tab === "drops" && <DropsTab key={rk} />}
      {tab === "sections" && <SectionsTab key={rk} />}
      {tab === "banners" && <BannersTab key={rk} />}
      {tab === "navigation" && <NavigationTab key={rk} />}
      {tab === "shipping" && <ShippingTab key={rk} />}
      {tab === "instagram" && <InstagramTab key={rk} />}
      {tab === "inbox" && <BroadcastTab key={rk} />}
      {tab === "coupons" && <CouponsTab key={rk} />}
      {tab === "suggestions" && <SuggestionsTab key={rk} />}
      {tab === "hero" && <HeroTab key={rk} />}
      {tab === "sizes" && <SizeGuidesTab key={rk} />}
      {tab === "payment" && <PaymentTab key={rk} />}
      {tab === "receipts" && <ReceiptsTab key={rk} />}
      {tab === "promo" && <PromoTab key={rk} />}
      {tab === "customers" && <CustomersTab key={rk} onMessage={(n) => { sessionStorage.setItem("vice-msg-to", "#" + n); setTab("inbox"); }} />}
    </div>
  );
}

const AVAIL = [{ v: "in", l: "In stock" }, { v: "out", l: "Sold out" }, { v: "soon", l: "Soon" }];
const statusOf = (p: { in_stock: boolean; coming_soon: boolean }) => (p.coming_soon ? "soon" : p.in_stock ? "in" : "out");
const statusFields = (st: string) => ({ in_stock: st === "in", coming_soon: st === "soon" });
const PRESET_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL", "One size"];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || `item-${Date.now()}`;

function ProductsTab() {
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const load = async () => {
    const { data } = await supabase.from("products").select("*").order("sort").order("created_at");
    setRows((data ?? []) as unknown as ProductRow[]);
  };
  useEffect(() => { load(); }, []);
  const after = async () => { await load(); await loadCatalog(true); };

  // Stock changes are staged and only written when "Save changes" is pressed.
  const [pending, setPending] = useState<Record<string, string>>({});
  const [savingSt, setSavingSt] = useState(false);
  const setStatus = (p: ProductRow, st: string) => setPending((m) => { const n = { ...m }; if (st === statusOf(p)) delete n[p.id]; else n[p.id] = st; return n; });
  const saveStatuses = async () => {
    setSavingSt(true);
    for (const [id, st] of Object.entries(pending)) await supabase.from("products").update(statusFields(st)).eq("id", id);
    setPending({}); setSavingSt(false); after();
  };
  const remove = async (p: ProductRow) => { if (!confirm(`Remove ${p.name}?`)) return; await supabase.from("products").delete().eq("id", p.id); after(); };

  const [q, setQ] = useState("");
  const [fStatus, setFStatus] = useState<"all" | "in" | "out" | "soon">("all");
  const [fCat, setFCat] = useState("all");
  const cats = [...new Set(rows.map((r) => r.category).filter(Boolean))];
  const shown = rows.filter((p) => (fStatus === "all" || statusOf(p) === fStatus) && (fCat === "all" || p.category === fCat) && p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const count = (st: string) => rows.filter((p) => statusOf(p) === st).length;
  const blank: ProductRow = { id: "", name: "", price: 0, images: [], colors: [{ name: "Black", hex: "#0d0d0d" }], sizes: ["S", "M", "L", "XL", "XXL"], category: "tee", type: "single", drop_name: null, in_stock: true, coming_soon: false, badge: null, sort: rows.length + 1, description: "", details: [], sale_price: null } as ProductRow;
  const tone: Record<string, string> = { in: "bg-primary text-primary-foreground", out: "bg-muted text-muted-foreground", soon: "bg-foreground text-background" };

  if (editing) return <ProductForm initial={editing} onDone={() => { setEditing(null); after(); }} />;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold uppercase">Designs</h2>
          <p className="text-sm text-muted-foreground">{rows.length} designs · {count("in")} in stock · {count("out")} sold out · {count("soon")} soon</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing(blank)}>+ Add design</button>
      </div>

      <div className="glass flex flex-col gap-3 border border-border p-3 sm:flex-row sm:items-center">
        <input className={`${input} sm:flex-1`} placeholder="Search designs…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${input} sm:w-44`} value={fCat} onChange={(e) => setFCat(e.target.value)}>
          <option value="all">All categories</option>
          {cats.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="flex gap-1 overflow-x-auto">
          {(["all", "in", "out", "soon"] as const).map((st) => (
            <button key={st} onClick={() => setFStatus(st)} className={`h-11 whitespace-nowrap border px-3 text-[11px] font-semibold uppercase ${fStatus === st ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground"}`}>
              {st === "all" ? "All" : AVAIL.find((a) => a.v === st)!.l}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="border border-dashed border-border p-10 text-center text-sm text-muted-foreground">No designs match. <button className="underline" onClick={() => { setQ(""); setFStatus("all"); setFCat("all"); }}>Clear filters</button></div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((p) => {
            const st = pending[p.id] ?? statusOf(p);
            const onSale = p.sale_price != null && p.sale_price < p.price;
            return (
              <div key={p.id} className="glass group flex flex-col overflow-hidden border border-border transition hover:border-primary">
                <button onClick={() => setEditing(p)} className="relative aspect-[4/5] overflow-hidden bg-muted text-left">
                  {p.images[0] ? <img src={resolveImage(p.images[0])} alt={p.name} className={`h-full w-full object-cover transition duration-300 group-hover:scale-105 ${st === "soon" ? "blur-[2px]" : ""}`} /> : <span className="flex h-full items-center justify-center text-xs uppercase text-muted-foreground">No photo</span>}
                  <span className={`absolute left-2 top-2 px-2 py-0.5 text-[10px] font-semibold uppercase ${tone[st]}`}>{AVAIL.find((a) => a.v === st)!.l}</span>
                  {onSale && <span className="absolute right-2 top-2 bg-destructive px-2 py-0.5 text-[10px] font-semibold uppercase text-destructive-foreground">Sale</span>}
                  <span className="absolute inset-x-0 bottom-0 bg-background/85 py-2 text-center text-[11px] font-semibold uppercase opacity-0 transition group-hover:opacity-100">Edit design</span>
                </button>
                <div className="flex flex-1 flex-col gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold uppercase">{p.name}</p>
                    <p className="text-xs text-muted-foreground">{onSale ? <><s>${p.price}</s> <b className="text-destructive">${p.sale_price}</b></> : `$${p.price}`} · {p.category}</p>
                    <p className="truncate text-[10px] uppercase text-muted-foreground">{p.type.startsWith("section:") ? p.type.slice(8) : p.type}{p.drop_name ? ` · ${p.drop_name}` : ""}</p>
                  </div>
                  <div className="mt-auto flex gap-1">
                    <select value={st} onChange={(e) => setStatus(p, e.target.value)} className="h-8 min-w-0 flex-1 border border-border bg-background px-1 text-[11px]">{AVAIL.map((a) => <option key={a.v} value={a.v}>{a.l}</option>)}</select>
                    <button onClick={() => remove(p)} aria-label={`Remove ${p.name}`} className="btn btn-ghost h-8 px-2 text-[10px]">✕</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <details className="glass border border-border p-4">
        <summary className="cursor-pointer text-sm font-semibold uppercase">Category order on the shop</summary>
        <div className="mt-4"><CategoryOrderEditor /></div>
      </details>
      {Object.keys(pending).length > 0 && (
        <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
          <span className="flex-1 text-xs text-muted-foreground">{Object.keys(pending).length} stock change(s) not saved.</span>
          <button disabled={savingSt} className="btn btn-ghost" onClick={() => setPending({})}>Discard</button>
          <button disabled={savingSt} className="btn btn-primary" onClick={saveStatuses}>{savingSt ? "Saving…" : "Save changes"}</button>
        </div>
      )}
    </div>
  );
}

const PRESET_CATS = ["hoodie", "tee", "cap", "vest", "sweater", "jeans", "carpet", "accessory"];
const CAT_KEY = "vice-custom-categories";
function CategoryPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [custom, setCustom] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  useEffect(() => {
    let saved: string[] = [];
    try { saved = JSON.parse(localStorage.getItem(CAT_KEY) || "[]"); } catch { /* ignore */ }
    supabase.from("products").select("category").then(({ data }) => {
      const fromDb = (data ?? []).map((r: { category: string }) => r.category).filter(Boolean);
      setCustom([...new Set([...saved, ...fromDb])].filter((c) => !PRESET_CATS.includes(c)));
    });
    setCustom(saved);
  }, []);
  const save = (list: string[]) => { setCustom(list); localStorage.setItem(CAT_KEY, JSON.stringify(list)); };
  const add = () => {
    const v = draft.trim().toLowerCase();
    if (!v) return;
    if (!PRESET_CATS.includes(v) && !custom.includes(v)) save([...custom, v]);
    onChange(v); setDraft(""); setAdding(false);
  };
  const all = [...PRESET_CATS, ...custom];
  if (value && !all.includes(value)) all.push(value);
  return (
    <div><label className={label}>Category</label>
      {adding ? (
        <div className="flex gap-2">
          <input autoFocus className={input} value={draft} placeholder="New category, e.g. jacket" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
          <button type="button" onClick={add} className="btn btn-primary h-11 shrink-0">Save</button>
          <button type="button" onClick={() => setAdding(false)} className="btn btn-ghost h-11 shrink-0">×</button>
        </div>
      ) : (
        <select className={input} value={value} onChange={(e) => e.target.value === "__new" ? setAdding(true) : onChange(e.target.value)}>
          {all.map((c) => <option key={c} value={c}>{c}</option>)}
          <option value="__new">+ Add custom category…</option>
        </select>
      )}
      {custom.includes(value) && !adding && (
        <button type="button" onClick={() => save(custom.filter((c) => c !== value))} className="mt-1 text-[10px] text-muted-foreground underline">Remove "{value}" from saved categories</button>
      )}
    </div>
  );
}

function ProductForm({ initial, onDone }: { initial: ProductRow; onDone: () => void }) {
  const isNew = !initial.id;
  // Each color owns its photos. Older designs kept them in a separate main gallery: move those into colors that have none.
  const [p, setP] = useState<ProductRow>(() => ({ ...initial, colors: initial.colors.map((c) => (c.images?.length ? c : { ...c, images: [...initial.images] })) }));
  const [customSize, setCustomSize] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const allSizes = [...PRESET_SIZES, ...p.sizes.filter((s) => !PRESET_SIZES.includes(s))];
  const toggleSize = (sz: string) => set("sizes", p.sizes.includes(sz) ? p.sizes.filter((x) => x !== sz) : [...p.sizes, sz]);
  const addCustom = () => { const v = customSize.trim(); if (v && !p.sizes.includes(v)) set("sizes", [...p.sizes, v]); setCustomSize(""); };
  const setDetail = (i: number, k: "label" | "value", v: string) => set("details", p.details.map((d, j) => (j === i ? { ...d, [k]: v } : d)));
  const set = <K extends keyof ProductRow>(k: K, v: ProductRow[K]) => setP((x) => ({ ...x, [k]: v }));

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true); setErr("");
    const urls: string[] = [];
    for (const f of Array.from(files)) {
      const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${f.name.split(".").pop()}`;
      const up = await supabase.storage.from("product-images").upload(path, f, { contentType: f.type });
      if (up.error) { setErr(up.error.message); continue; }
      const { data } = await supabase.storage.from("product-images").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (data?.signedUrl) urls.push(data.signedUrl);
    }
    setP((x) => ({ ...x, images: [...x.images, ...urls] }));
    setBusy(false);
  };

  const save = async () => {
    if (!p.name.trim()) return setErr("Enter a name");
    setBusy(true); setErr("");
    const colors = p.colors.filter((c) => c.name.trim()).map((c) => ({ ...c, name: c.name.trim() }));
    const cover = colors.find((c) => c.cover) ?? colors[0];
    const images = cover?.images?.length ? cover.images : p.images;
    const row = { ...p, id: isNew ? slug(p.name) : p.id, colors, images, price: Number(p.price), drop_name: p.type === "drop" ? p.drop_name || "Night Shift" : null, badge: p.badge || null,
      category: p.category.trim().toLowerCase() || "tee", description: p.description?.trim() || null,
      details: p.details.filter((d) => d.label.trim() && d.value.trim()),
      sale_price: p.sale_price == null || Number.isNaN(Number(p.sale_price)) || Number(p.sale_price) <= 0 ? null : Number(p.sale_price) };
    if (row.sale_price != null && row.sale_price >= row.price) { setBusy(false); return setErr("Sale price must be lower than the regular price"); }
    const { error } = isNew ? await supabase.from("products").insert(row) : await supabase.from("products").update(row).eq("id", p.id);
    setBusy(false);
    if (error) return setErr(error.message);
    onDone();
  };

  return (
    <div className="glass w-full max-w-3xl space-y-6 border border-border p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <button onClick={onDone} className="mb-1 text-xs uppercase text-muted-foreground hover:text-foreground">← All designs</button>
          <h2 className="font-display text-2xl font-semibold uppercase">{isNew ? "New design" : p.name || "Edit design"}</h2>
        </div>
        {p.images[0] && <img src={resolveImage(p.images[0])} alt="" className="h-16 w-14 object-cover" />}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className={label}>Name</label><input className={input} value={p.name} onChange={(e) => set("name", e.target.value)} /></div>
        <div><label className={label}>Price (USD)</label><input className={input} type="number" min={0} value={p.price} onChange={(e) => set("price", Number(e.target.value))} /></div>
        <CategoryPicker value={p.category} onChange={(v) => set("category", v)} />
        <div><label className={label}>Sale price (leave empty = no sale)</label><input className={input} type="number" min={0} value={p.sale_price ?? ""} onChange={(e) => set("sale_price", e.target.value === "" ? null : Number(e.target.value))} /></div>
        <div><label className={label}>Section</label>
          <select className={input} value={p.type.startsWith("section:") ? "section" : p.type} onChange={(e) => set("type", e.target.value === "section" ? "section:" : e.target.value)}>
            <option value="single">Singles</option><option value="drop">Drop</option><option value="section">Custom section…</option>
          </select></div>
        {p.type === "drop" && <div><label className={label}>Drop name</label><input className={input} value={p.drop_name ?? ""} onChange={(e) => set("drop_name", e.target.value)} /></div>}
        {p.type.startsWith("section:") && <div><label className={label}>Custom section name</label><input className={input} value={p.type.slice(8)} placeholder="e.g. Summer Picks" onChange={(e) => set("type", `section:${e.target.value}`)} /></div>}
        <div><label className={label}>Badge (optional)</label><input className={input} value={p.badge ?? ""} placeholder="New" onChange={(e) => set("badge", e.target.value)} /></div>
        <div className="sm:col-span-2"><label className={label}>Available sizes</label>
          <div className="flex flex-wrap gap-2">
            {allSizes.map((sz) => (
              <label key={sz} className={`flex h-10 cursor-pointer items-center gap-2 border px-3 text-xs font-semibold uppercase ${p.sizes.includes(sz) ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                <input type="checkbox" className="sr-only" checked={p.sizes.includes(sz)} onChange={() => toggleSize(sz)} />{sz}
              </label>
            ))}
          </div>
          <div className="mt-2 flex gap-2"><input className={input} value={customSize} placeholder="Custom size, e.g. 2×3 m²" onChange={(e) => setCustomSize(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} /><button type="button" onClick={addCustom} className="btn btn-ghost h-11 shrink-0">+ Add size</button></div>
        </div>
        <div className="sm:col-span-2"><label className={label}>Description (shown on the product page)</label><textarea className={`${input} h-28 py-2`} value={p.description ?? ""} onChange={(e) => set("description", e.target.value)} /></div>
        <div className="sm:col-span-2"><label className={label}>Details (e.g. Material: Cotton, Area: 6 m²)</label>
          <div className="space-y-2">
            {p.details.map((d, i) => (
              <div key={i} className="flex gap-2">
                <input className={input} placeholder="Name" value={d.label} onChange={(e) => setDetail(i, "label", e.target.value)} />
                <input className={input} placeholder="Value" value={d.value} onChange={(e) => setDetail(i, "value", e.target.value)} />
                <button type="button" onClick={() => set("details", p.details.filter((_, j) => j !== i))} className="btn btn-ghost h-11 shrink-0">×</button>
              </div>
            ))}
            <button type="button" onClick={() => set("details", [...p.details, { label: "", value: "" }])} className="btn btn-ghost h-9 text-[10px]">+ Add detail</button>
          </div>
        </div>
        <div className="sm:col-span-2"><label className={label}>Colors</label><ColorsEditor colors={p.colors} sizes={p.sizes} onChange={(c) => set("colors", c)} /></div>
      </div>
      <div className="flex flex-wrap gap-6 text-sm">
        {AVAIL.map((a) => (
          <label key={a.v} className="flex items-center gap-2"><input type="radio" name="avail" checked={statusOf(p) === a.v} onChange={() => setP((x) => ({ ...x, ...statusFields(a.v) }))} /> {a.l}</label>
        ))}
        <span className="text-xs text-muted-foreground">"Soon" blurs the photo on the shop.</span>
      </div>
      <div>
        {p.sizes.length > 1 ? (<>
          <label className={label}>Pieces in stock per size (optional — empty = unlimited)</label>
          <div className="flex flex-wrap gap-3">
            {p.sizes.map((sz) => (
              <div key={sz} className="w-20">
                <span className="mb-1 block text-xs font-semibold uppercase">{sz}</span>
                <input className={input} type="number" min={0} placeholder="∞" value={p.size_stock?.[sz] ?? ""} onChange={(e) => {
                  const v = e.target.value === "" ? null : Math.max(0, Math.floor(Number(e.target.value)));
                  setP((x) => {
                    const ss = { ...(x.size_stock ?? {}) }; if (v == null) delete ss[sz]; else ss[sz] = v;
                    const listed = x.sizes.filter((k) => typeof ss[k] === "number");
                    const allZero = listed.length === x.sizes.length && listed.every((k) => ss[k] === 0);
                    return { ...x, size_stock: Object.keys(ss).length ? ss : null, stock: null, ...(allZero ? { in_stock: false } : v ? (!x.coming_soon ? { in_stock: true } : {}) : {}) };
                  });
                }} />
              </div>
            ))}
          </div>
        </>) : (<div className="max-w-xs">
          <label className={label}>Pieces in stock (optional — empty = unlimited)</label>
          <input className={input} type="number" min={0} value={p.stock ?? ""} placeholder="Unlimited" onChange={(e) => { const v = e.target.value === "" ? null : Math.max(0, Math.floor(Number(e.target.value))); setP((x) => ({ ...x, stock: v, size_stock: null, ...(v != null && v > 0 && !x.coming_soon ? { in_stock: true } : {}), ...(v === 0 ? { in_stock: false } : {}) })); }} />
        </div>)}
        <p className="mt-1 text-xs text-muted-foreground">Goes down with every order, comes back when an order is canceled or declined. At 0 it shows Sold out. 10 or less shows "Low stock".</p>
      </div>
      {p.colors.length === 0 && <div>
        <label className={label}>Photos</label>
        <p className="mb-3 text-xs text-muted-foreground">Photo 1 is the card photo. The photo tagged <b>Back</b> (or photo 2) shows when hovering on the home page. Use the arrows to reorder.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {p.images.map((src, i) => {
            const nm = imageName(src);
            const rename = (v: string) => set("images", p.images.map((x, j) => (j === i ? withImageName(x, v) : x)));
            const moveTo = (d: number) => { const j = i + d; if (j < 0 || j >= p.images.length) return; const n = [...p.images]; [n[i], n[j]] = [n[j]!, n[i]!]; set("images", n); };
            return (
              <div key={i} className="overflow-hidden border border-border bg-background/40">
                <div className="relative aspect-[4/5] bg-muted">
                  <img src={resolveImage(src)} alt={nm || `Photo ${i + 1}`} className="h-full w-full object-cover" />
                  <span className="absolute left-2 top-2 bg-background/85 px-2 py-0.5 text-[10px] font-semibold uppercase">{i === 0 ? "★ Card photo" : `#${i + 1}`}</span>
                  <button type="button" aria-label="Delete photo" onClick={() => confirm("Delete this photo?") && set("images", p.images.filter((_, j) => j !== i))} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center bg-primary text-sm text-primary-foreground">×</button>
                  {nm && <span className="absolute bottom-2 left-2 bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase text-primary-foreground">{nm}</span>}
                </div>
                <div className="space-y-2 p-2">
                  <div className="flex flex-wrap gap-1">
                    {["Front", "Back", "Close-up", "Detail", "Lay"].map((a) => (
                      <button key={a} type="button" onClick={() => rename(nm === a ? "" : a)} className={`border px-1.5 py-0.5 text-[10px] uppercase ${nm === a ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>{a}</button>
                    ))}
                  </div>
                  <input className="h-8 w-full border border-border bg-background px-2 text-xs outline-none focus:border-primary" placeholder="Custom name" value={nm} onChange={(e) => rename(e.target.value)} />
                  <div className="flex gap-1">
                    <button type="button" onClick={() => moveTo(-1)} disabled={i === 0} className="btn btn-ghost h-7 flex-1 px-0 text-xs disabled:opacity-30">←</button>
                    <button type="button" onClick={() => moveTo(1)} disabled={i === p.images.length - 1} className="btn btn-ghost h-7 flex-1 px-0 text-xs disabled:opacity-30">→</button>
                  </div>
                </div>
              </div>
            );
          })}
          <label className={`flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-border text-center text-xs uppercase text-muted-foreground transition hover:border-primary hover:text-foreground ${busy ? "pointer-events-none opacity-60" : ""}`}>
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M16 5h6"/><path d="M19 2v6"/><path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/><circle cx="9" cy="9" r="2"/></svg>
            <span className="font-semibold">{busy ? "Uploading…" : "Add photos"}</span>
            <span className="text-[10px] normal-case">Pick several at once</span>
            <input type="file" accept="image/*" multiple className="hidden" disabled={busy} onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
          </label>
        </div>
      </div>}
      {err && <p className="text-sm text-primary">{err}</p>}
      <div className="sticky bottom-0 -mx-4 flex gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <button disabled={busy} onClick={save} className="btn btn-primary flex-1 sm:flex-none">{busy ? "Saving…" : "Save changes"}</button>
        <button onClick={onDone} className="btn btn-ghost">Cancel</button>
      </div>
    </div>
  );
}

function BundlesTab() {
  const [rows, setRows] = useState<BundleRow[]>([]);
  const [prods, setProds] = useState<{ id: string; name: string; price: number }[]>([]);
  const sumOf = (ids: string[]) => ids.reduce((s, id) => s + Number(prods.find((p) => p.id === id)?.price ?? 0), 0);
  const [editing, setEditing] = useState<BundleRow | null>(null);
  const [err, setErr] = useState("");
  const [covers, setCovers] = useState<Record<string, string>>({});
  const [cover, setCover] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const [b, p, c] = await Promise.all([supabase.from("bundles").select("*").order("sort"), supabase.from("products").select("id,name,price").order("sort"), supabase.from("store_settings").select("value").eq("key", "bundle_covers_json").maybeSingle()]);
    setRows((b.data ?? []) as BundleRow[]); setProds(p.data ?? []);
    try { setCovers(c.data?.value ? JSON.parse(c.data.value) : {}); } catch { setCovers({}); }
  };
  const saveCovers = async (next: Record<string, string>) => {
    setCovers(next);
    return supabase.from("store_settings").upsert({ key: "bundle_covers_json", value: JSON.stringify(next), updated_at: new Date().toISOString() });
  };
  const uploadCover = async (f?: File) => {
    if (!f) return;
    setBusy(true); setErr("");
    const path = `bundle-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${f.name.split(".").pop()}`;
    const up = await supabase.storage.from("product-images").upload(path, f, { contentType: f.type });
    if (up.error) { setErr(up.error.message); setBusy(false); return; }
    const { data } = await supabase.storage.from("product-images").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
    if (data?.signedUrl) setCover(data.signedUrl);
    setBusy(false);
  };
  useEffect(() => { load(); }, []);
  const after = async () => { await load(); await loadCatalog(true); };

  const save = async () => {
    if (!editing) return;
    if (!editing.name.trim() || editing.product_ids.length < 2) return setErr("Give it a name and pick at least 2 pieces");
    if (Number(editing.price) >= sumOf(editing.product_ids)) return setErr("Bundle price should be lower than the pieces bought separately");
    const isNew = !editing.id;
    const row = { ...editing, id: isNew ? slug(editing.name) : editing.id, price: Number(editing.price) };
    const { error } = isNew ? await supabase.from("bundles").insert(row) : await supabase.from("bundles").update(row).eq("id", editing.id);
    if (error) return setErr(error.message);
    const next = { ...covers }; if (cover) next[row.id] = cover; else delete next[row.id];
    if (next[row.id] !== covers[row.id]) { const r = await saveCovers(next); if (r.error) return setErr(r.error.message); }
    setEditing(null); setErr(""); after();
  };
  const edit = (b: BundleRow) => { setEditing(b); setCover(covers[b.id] ?? ""); };
  const remove = async (b: BundleRow) => { if (!confirm(`Remove ${b.name}?`)) return; await supabase.from("bundles").delete().eq("id", b.id); const n = { ...covers }; delete n[b.id]; await saveCovers(n); after(); };

  if (editing) return (
    <div className="glass w-full max-w-2xl space-y-4 border border-border p-4 sm:p-6">
      <h2 className="font-display text-2xl font-semibold uppercase">{editing.id ? "Edit bundle" : "New bundle"}</h2>
      <div><label className={label}>Name</label><input className={input} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
      <div><label className={label}>Bundle price (USD)</label><input className={input} type="number" min={0} value={editing.price} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} /></div>
      <div>
        <label className={label}>Cover picture</label>
        <div className="flex items-center gap-3">
          {cover && <img src={cover} alt="Bundle cover" className="h-24 w-20 border border-border object-cover" />}
          <label className="btn btn-ghost inline-flex cursor-pointer">{busy ? "Uploading…" : cover ? "Change cover" : "+ Upload cover"}<input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => { void uploadCover(e.target.files?.[0]); e.target.value = ""; }} /></label>
          {cover && <button type="button" onClick={() => setCover("")} className="btn btn-ghost h-9 px-3 text-[10px]">Remove</button>}
        </div>
        <p className="mt-1 text-[10px] text-muted-foreground">Shown on the homepage. Without a cover, the pieces' photos are used.</p>
      </div>
      <p className="text-sm">Pieces bought separately: <s className="text-muted-foreground">${sumOf(editing.product_ids)}</s> → bundle <b>${editing.price}</b>{sumOf(editing.product_ids) > editing.price && <span className="text-primary"> (saves ${sumOf(editing.product_ids) - editing.price})</span>}</p>
      <div>
        <label className={label}>Pieces</label>
        <div className="grid gap-2 sm:grid-cols-2">
          {prods.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={editing.product_ids.includes(p.id)} onChange={(e) => setEditing({ ...editing, product_ids: e.target.checked ? [...editing.product_ids, p.id] : editing.product_ids.filter((x) => x !== p.id) })} />
              {p.name} <span className="text-muted-foreground">${p.price}</span>
            </label>
          ))}
        </div>
      </div>
      {err && <p className="text-sm text-primary">{err}</p>}
      <div className="flex gap-3"><button onClick={save} className="btn btn-primary">Save</button><button onClick={() => { setEditing(null); setErr(""); }} className="btn btn-ghost">Cancel</button></div>
    </div>
  );
  return (
    <div>
      <button className="btn btn-primary mb-6" onClick={() => setEditing({ id: "", name: "", product_ids: [], price: 0, sort: rows.length + 1 })}>+ Add bundle</button>
      <div className="grid gap-3">
        {rows.map((b) => (
          <div key={b.id} className="glass flex flex-wrap items-center gap-3 border border-border p-4 sm:flex-nowrap">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium uppercase">{b.name} · <s className="text-muted-foreground">${sumOf(b.product_ids)}</s> <b>${b.price}</b></p>
              <p className="truncate text-xs text-muted-foreground">{b.product_ids.map((id) => prods.find((p) => p.id === id)?.name ?? id).join(" + ")}</p>
            </div>
            <button onClick={() => setEditing(b)} className="btn btn-ghost h-9 px-3 text-[10px]">Edit</button>
            <button onClick={() => remove(b)} className="btn btn-ghost h-9 px-3 text-[10px]">Remove</button>
          </div>
        ))}
      </div>
    </div>
  );
}

const STATUSES = ORDER_STATUSES.filter((s) => s !== "Canceled");

function OrdersTab() {
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [filter, setFilter] = useState("All");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [updated, setUpdated] = useState("");
  const [savedId, setSavedId] = useState("");
  const load = async () => {
    setBusy(true);
    const { data } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
    setRows((data ?? []) as OrderRow[]);
    setUpdated(new Date().toLocaleTimeString());
    setBusy(false);
  };
  useEffect(() => {
    load();
    // Keep the list fresh so customer cancellations show up without a manual refresh.
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 15000);
    return () => clearInterval(t);
  }, []);
  const norm = (s: string) => { const n = s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); return n === "Delivered" ? "Completed" : n; };
  const locked = (o: OrderRow) => norm(o.status) === "Canceled";
  // Only updates the order if it is not canceled in the database right now,
  // so a stale screen can never overwrite a customer's cancellation.
  const guardedUpdate = async (o: OrderRow, status: string) => {
    const { data, error } = await supabase.from("orders").update({ status }).eq("id", o.id).not("status", "ilike", "canceled").select("id");
    if (error) { alert(error.message); return false; }
    if (!data || data.length === 0) {
      alert(`Order ${o.order_code} was canceled by the customer. Its status can't be changed.`);
      load();
      return false;
    }
    return true;
  };
  const quick = async (o: OrderRow, status: string) => {
    if (locked(o)) return alert("The customer canceled this order. Its status can't be changed.");
    if (await guardedUpdate(o, status)) load();
  };
  const saveStatus = async (o: OrderRow) => {
    const status = drafts[o.id];
    if (!status || locked(o)) return;
    if (!(await guardedUpdate(o, status))) return;
    setDrafts((d) => { const n = { ...d }; delete n[o.id]; return n; });
    setSavedId(o.id); setTimeout(() => setSavedId(""), 2000);
    load();
  };
  const removeOrder = async (o: OrderRow) => {
    if (!confirm(`Delete order ${o.order_code} forever?`)) return;
    const { error } = await supabase.from("orders").delete().eq("id", o.id);
    if (error) return alert(error.message);
    load();
  };
  const active = rows.filter((o) => norm(o.status) !== "Archived");
  const archived = rows.filter((o) => norm(o.status) === "Archived");
  const shown = filter === "Archived" ? archived : filter === "All" ? active : active.filter((o) => norm(o.status) === filter);

  return (
    <div>
      <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:hidden">
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-11 min-w-0 border border-border bg-background px-3 text-sm outline-none focus:border-primary">
          {["All", ...STATUSES, "Canceled", "Archived"].map((s) => (
            <option key={s} value={s}>{s === "Canceled" ? "Canceled by customer" : s} ({s === "All" ? active.length : rows.filter((o) => norm(o.status) === s).length})</option>
          ))}
        </select>
        <button onClick={load} disabled={busy} aria-label="Refresh orders" className="btn btn-primary h-11 px-4 text-sm">{busy ? "…" : "↻"}</button>
        {updated && <span className="col-span-2 text-xs text-muted-foreground">Last checked {updated}</span>}
      </div>
      <div className="mb-6 hidden flex-wrap items-center gap-2 sm:flex">
        {["All", ...STATUSES, "Canceled", "Archived"].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`btn h-9 px-3 text-[10px] ${filter === s ? "btn-primary" : "btn-ghost"}`}>
            {s === "Canceled" ? "Canceled by customer" : s} ({s === "All" ? active.length : rows.filter((o) => norm(o.status) === s).length})
          </button>
        ))}
        <button onClick={load} disabled={busy} className="btn btn-primary h-9 px-3 text-[10px]">{busy ? "Refreshing…" : "↻ Refresh orders"}</button>
        {updated && <span className="text-xs text-muted-foreground">Last checked {updated}</span>}
      </div>
      {shown.length === 0 && <p className="text-sm text-muted-foreground">No orders yet.</p>}
      <div className="grid gap-3">
        {shown.map((o) => {
          const all = Array.isArray(o.items) ? (o.items as { kind: string; image?: string }[]) : [];
          const receipt = all.find((x) => x.kind === "receipt")?.image;
          const ship = all.find((x) => x.kind === "shipping") as { company?: string; branch?: string } | undefined;
          const items = Array.isArray(o.items) ? (all.filter((x) => Array.isArray((x as { pieces?: unknown }).pieces)) as { kind: string; qty: number; unitPrice: number; pieces: { name: string; size: string; color: string }[] }[]) : [];
          const current = drafts[o.id] ?? norm(o.status);
          const dirty = drafts[o.id] && drafts[o.id] !== norm(o.status);
          return (
            <div key={o.id} className="glass border border-border p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
                <div>
                  <p className="font-display text-lg font-semibold">{o.order_code} · ${o.total}</p>
                  <p className="text-xs text-muted-foreground">Ordered {new Date(o.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
                  <div className="mt-2"><StatusBadge s={norm(o.status)} /></div>
                  {norm(o.status) === "Canceled" && <p className="mt-1 text-xs font-semibold text-destructive">Customer canceled this order — refund needed. Status is locked.</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                {norm(o.status) === "Pending" && <>
                  <button onClick={() => quick(o, "Confirmed")} className="btn btn-ghost h-9 px-3 text-[10px]">✓ Confirm</button>
                  <button onClick={() => quick(o, "Declined")} className="btn h-9 bg-red-600 px-3 text-[10px] text-white">✕ Decline</button>
                </>}
                {locked(o) ? <span className="inline-flex h-9 items-center gap-1.5 border border-border bg-muted px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">🔒 Locked · canceled by customer</span> : <>
                <select value={current} onChange={(e) => setDrafts((d) => ({ ...d, [o.id]: e.target.value }))} className="h-9 min-w-0 flex-1 sm:flex-none border border-border bg-background px-2 text-sm">
                  {current === "Canceled" && <option value="Canceled" disabled>Canceled by customer</option>}
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
                {dirty && <button onClick={() => saveStatus(o)} className="btn btn-primary h-9 px-3 text-[10px]">Save</button>}
                {savedId === o.id && <span className="text-xs text-primary">Saved ✓</span>}
                {norm(o.status) === "Archived"
                  ? <button onClick={() => quick(o, "Pending")} className="btn btn-ghost h-9 px-3 text-[10px]">Unarchive</button>
                  : <button onClick={() => quick(o, "Archived")} className="btn btn-ghost h-9 px-3 text-[10px]">Archive</button>}
                </>}
                <button onClick={() => removeOrder(o)} className="btn btn-ghost h-9 px-3 text-[10px] text-destructive">Delete</button>
                </div>
              </div>
              <div className="mt-3 grid gap-1 break-words text-sm sm:grid-cols-2">
                <p><span className="text-muted-foreground">Name:</span> {o.name}</p>
                <p><span className="text-muted-foreground">Phone:</span> <a className="underline" href={`https://wa.me/${o.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">{o.phone}</a></p>
                <p><span className="text-muted-foreground">Governorate:</span> {o.governorate}</p>
                {ship && <p className="sm:col-span-2" dir="auto"><span className="text-muted-foreground">Shipping:</span> {ship.company} — {ship.branch}</p>}
                <p><span className="text-muted-foreground">Address:</span> {o.address}</p>
                {o.notes && <p className="sm:col-span-2"><span className="text-muted-foreground">Notes:</span> {o.notes}</p>}
              </div>
              {receipt ? <a href={receipt} target="_blank" rel="noopener noreferrer" className="mt-3 block"><img src={receipt} alt="Payment receipt" className="max-h-40 border border-border" /><span className="text-xs underline">Payment receipt — open full</span></a> : <p className="mt-3 text-xs text-destructive">No receipt uploaded</p>}
              <ul className="mt-3 space-y-1 break-words border-t border-border pt-3 text-sm">
                {items.map((it, i) => (
                  <li key={i}>{it.qty} × {it.pieces.map((pc) => `${pc.name} (${[pc.color, pc.size].filter(Boolean).join(", ")})`).join(" + ")} — ${it.unitPrice * it.qty}</li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
