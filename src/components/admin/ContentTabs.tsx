import { useEffect, useState } from "react";
import { supabase } from "@/lib/store-client";
import { storeClient } from "@/lib/store-client";
import { BANNER_PLACEMENTS, dropClosed, loadCatalog, resolveImage, toBanner, type Banner, type BannerPlacement, type BannerSize, type CustomSection, type Drop, BUILTIN_SECTIONS } from "@/data/products";

const input = "h-11 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary";
const label = "nav-link mb-1 block";
type P = { id: string; name: string; type: string; drop_name: string | null; images: string[] };

async function readSetting<T>(key: string, fallback: T): Promise<T> {
  const { data } = await storeClient.from("store_settings").select("value").eq("key", key).maybeSingle();
  try { return data?.value ? (JSON.parse(data.value) as T) : fallback; } catch { return fallback; }
}
async function writeSetting(key: string, value: unknown) {
  const { error } = await storeClient.from("store_settings").upsert({ key, value: JSON.stringify(value), updated_at: new Date().toISOString() });
  if (!error) await loadCatalog(true);
  return error?.message ?? "";
}
function useProducts() {
  const [rows, setRows] = useState<P[]>([]);
  const load = async () => {
    const { data } = await supabase.from("products").select("id,name,type,drop_name,images").order("sort");
    setRows((data ?? []) as P[]);
  };
  useEffect(() => { load(); }, []);
  return { rows, load };
}
/** Toggle a product into (or out of) a drop or a custom section. */
async function assign(p: P, on: boolean, target: { drop?: string; section?: string }) {
  const patch = on
    ? target.drop ? { type: "drop", drop_name: target.drop } : { type: `section:${target.section}`, drop_name: null }
    : { type: "single", drop_name: null };
  await supabase.from("products").update(patch).eq("id", p.id);
}
function ProductPicker({ rows, isIn, onToggle }: { rows: P[]; isIn: (p: P) => boolean; onToggle: (p: P, on: boolean) => void }) {
  return (
    <div className="grid max-h-72 gap-1 overflow-y-auto border border-border p-2 sm:grid-cols-2">
      {rows.map((p) => (
        <label key={p.id} className="flex cursor-pointer items-center gap-2 p-1 text-xs">
          <input type="checkbox" checked={isIn(p)} onChange={(e) => onToggle(p, e.target.checked)} />
          <img src={resolveImage(p.images[0] ?? "")} alt="" className="h-8 w-7 object-cover" />
          <span className="truncate uppercase">{p.name}</span>
        </label>
      ))}
    </div>
  );
}

const toLocal = (iso?: string | null) => { if (!iso) return ""; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export function DropsTab() {
  const [list, setList] = useState<Drop[] | null>(null);
  const [saved, setSaved] = useState<Drop[]>([]);
  const [edit, setEdit] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const { rows, load } = useProducts();
  // Pending product moves: product id -> drop name (or null = remove from drop). Applied only on Save.
  const [moves, setMoves] = useState<Record<string, string | null>>({});
  useEffect(() => { readSetting<Drop[]>("drops_json", []).then((d) => { setList(d); setSaved(d); }); }, []);
  if (!list) return <p className="text-sm text-muted-foreground">Loading…</p>;

  const dirty = JSON.stringify(list) !== JSON.stringify(saved) || Object.keys(moves).length > 0;
  const dropOf = (p: P) => (p.id in moves ? moves[p.id] : p.type === "drop" ? p.drop_name : null);
  const save = async () => {
    setBusy(true); setMsg("");
    for (const [id, drop] of Object.entries(moves)) {
      const p = rows.find((r) => r.id === id); if (!p) continue;
      await assign(p, !!drop, drop ? { drop } : {});
    }
    const err = await writeSetting("drops_json", list);
    if (!err) { setSaved(list); setMoves({}); await load(); }
    setMsg(err || "Saved."); setBusy(false);
  };
  const discard = () => { setList(saved); setMoves({}); setEdit(null); setMsg("Changes discarded."); };
  const upd = (i: number, patch: Partial<Drop>) => { setMsg(""); setList(list.map((d, j) => (j === i ? { ...d, ...patch } : d))); };
  const upload = async (i: number, f?: File) => {
    if (!f) return;
    setBusy(true);
    const path = `drops/${Date.now()}.${f.name.split(".").pop()}`;
    const up = await supabase.storage.from("product-images").upload(path, f, { contentType: f.type });
    if (up.error) { setMsg(up.error.message); setBusy(false); return; }
    const { data } = await supabase.storage.from("product-images").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
    if (data?.signedUrl) upd(i, { cover: data.signedUrl });
    setBusy(false);
  };

  return (
    <div className="space-y-4 pb-20">
      <button className="btn btn-primary" onClick={() => { setList([...list, { name: "New drop", tagline: "", cover: "", endsAt: null, archived: false }]); setEdit(list.length); }}>+ Add drop</button>
      {list.length === 0 && <p className="text-sm text-muted-foreground">No drops saved yet — the site is showing the sample drops. Add your first drop to replace them.</p>}
      {list.map((d, i) => (
        <div key={i} className="glass border border-border p-4">
          <div className="flex flex-wrap items-center gap-4">
            {d.cover ? <img src={resolveImage(d.cover)} alt="" className={`h-20 w-16 object-cover ${dropClosed(d) ? "blur-[2px]" : ""}`} /> : <div className="h-20 w-16 border border-dashed border-border" />}
            <div className="min-w-0 flex-1">
              <p className="font-medium uppercase">{d.name}</p>
              <p className="text-xs text-muted-foreground">
                {d.archived ? "Archived (hidden)" : dropClosed(d) ? "Closed (blurred)" : d.endsAt ? `Closes ${new Date(d.endsAt).toLocaleString()}` : "Live, no timer"}
                {" · "}{rows.filter((p) => dropOf(p) === d.name).length} products
              </p>
            </div>
            <button className="btn btn-ghost h-9 px-3 text-[10px]" onClick={() => setEdit(edit === i ? null : i)}>{edit === i ? "Close" : "Edit"}</button>
            <button className="btn btn-ghost h-9 px-3 text-[10px]" onClick={() => upd(i, { archived: !d.archived })}>{d.archived ? "Unarchive" : "Archive"}</button>
            <button className="btn btn-ghost h-9 px-3 text-[10px]" onClick={() => { setList(list.filter((_, j) => j !== i)); setEdit(null); }}>Delete</button>
          </div>
          {edit === i && (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div><label className={label}>Drop name</label><input className={input} value={d.name} onChange={(e) => upd(i, { name: e.target.value })} /></div>
              <div><label className={label}>Tagline</label><input className={input} value={d.tagline} onChange={(e) => upd(i, { tagline: e.target.value })} /></div>
              <div><span className={label}>Cover picture</span><label className="btn btn-ghost inline-flex cursor-pointer">+ Upload cover<input type="file" accept="image/*" className="hidden" onChange={(e) => { void upload(i, e.target.files?.[0]); e.target.value = ""; }} /></label></div>
              <div><label className={label}>Closes at (leave empty for no timer)</label>
                <div className="flex gap-2">
                  <input type="datetime-local" className={input} value={toLocal(d.endsAt)} onChange={(e) => upd(i, { endsAt: e.target.value ? new Date(e.target.value).toISOString() : null })} />
                  <button type="button" className="btn btn-ghost h-11 shrink-0" onClick={() => upd(i, { endsAt: null })}>Clear</button>
                </div>
              </div>
              <div className="md:col-span-2"><label className={label}>Drop products (tick to add to this drop)</label>
                <ProductPicker rows={rows} isIn={(p) => dropOf(p) === d.name} onToggle={(p, on) => { setMsg(""); setMoves({ ...moves, [p.id]: on ? d.name : null }); }} />
                <p className="mt-1 text-[10px] text-muted-foreground">To upload a brand-new drop product, add it in Designs and choose type "drop" with this drop name.</p>
              </div>
            </div>
          )}
        </div>
      ))}
      {msg && <p className="text-sm text-primary">{msg}</p>}
      {dirty && (
        <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
          <span className="flex-1 text-xs text-muted-foreground">You have unsaved changes.</span>
          <button disabled={busy} className="btn btn-ghost" onClick={discard}>Discard</button>
          <button disabled={busy} className="btn btn-primary" onClick={save}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      )}
    </div>
  );
}

export function SectionsTab() {
  const [list, setList] = useState<CustomSection[] | null>(null);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const { rows, load } = useProducts();
  const [hidden, setHidden] = useState<string[]>([]);
  const [savedList, setSavedList] = useState<CustomSection[]>([]);
  const [savedHidden, setSavedHidden] = useState<string[]>([]);
  const [moves, setMoves] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    readSetting<CustomSection[]>("sections_json", []).then((d) => { setList(d); setSavedList(d); });
    readSetting<string[]>("hidden_sections_json", []).then((d) => { setHidden(d); setSavedHidden(d); });
  }, []);
  const toggleHidden = (id: string) => { setMsg(""); setHidden(hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id]); };
  if (!list) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const dirty = JSON.stringify(list) !== JSON.stringify(savedList) || JSON.stringify(hidden) !== JSON.stringify(savedHidden) || Object.keys(moves).length > 0;
  const sectionOf = (p: P) => (p.id in moves ? moves[p.id] : p.type.startsWith("section:") ? p.type.slice(8) : null);
  const save = (next: CustomSection[]) => { setMsg(""); setList(next); };
  const commit = async () => {
    setBusy(true);
    for (const [id, sec] of Object.entries(moves)) { const p = rows.find((r) => r.id === id); if (p) await assign(p, !!sec, sec ? { section: sec } : {}); }
    const e1 = await writeSetting("hidden_sections_json", hidden);
    const e2 = await writeSetting("sections_json", list);
    if (!e1 && !e2) { setSavedList(list); setSavedHidden(hidden); setMoves({}); await load(); }
    setMsg(e1 || e2 || "Saved."); setBusy(false);
  };
  const discard = () => { setList(savedList); setHidden(savedHidden); setMoves({}); setMsg("Changes discarded."); };
  const move = (i: number, d: number) => { const n = [...list]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j]!, n[i]!]; save(n); };
  const upd = (i: number, patch: Partial<CustomSection>) => { setMsg(""); setList(list.map((x, j) => (j === i ? { ...x, ...patch } : x))); };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Drops, Singles and Get the Fit (bundles) are built in. Add extra homepage sections here.</p>
      <div className="glass border border-border p-4">
        <p className="nav-link mb-2">Show on homepage</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {BUILTIN_SECTIONS.map((b) => (
            <label key={b.id} className="flex items-center justify-between gap-3 border border-border px-3 py-2 text-sm">
              <span>{b.label}</span>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">{hidden.includes(b.id) ? "Hidden" : "Visible"}<input type="checkbox" checked={!hidden.includes(b.id)} onChange={() => toggleHidden(b.id)} /></span>
            </label>
          ))}
        </div>
      </div>
      <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); const v = name.trim(); if (!v || list.some((s) => s.name === v)) return; save([...list, { name: v, showInNav: true }]); setName(""); }}>
        <input className={input} value={name} placeholder="Section name, e.g. Summer Picks" onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-primary h-11 shrink-0">+ Add section</button>
      </form>
      {list.map((s, i) => (
        <details key={s.name} className="glass border border-border p-4">
          <summary className="flex cursor-pointer flex-wrap items-center gap-3">
            <span className="min-w-0 flex-1 basis-full break-words font-medium uppercase sm:basis-auto">{s.name} <span className="text-xs normal-case text-muted-foreground">· {rows.filter((p) => p.type === `section:${s.name}`).length} products</span></span>
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={s.showInNav} onChange={(e) => save(list.map((x, j) => (j === i ? { ...x, showInNav: e.target.checked } : x)))} /> In menu</label>
            <button type="button" className="btn btn-ghost h-8 px-2 text-[10px]" onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="btn btn-ghost h-8 px-2 text-[10px]" onClick={() => move(i, 1)}>↓</button>
            <button type="button" className="btn btn-ghost h-8 px-3 text-[10px]" onClick={() => save(list.filter((_, j) => j !== i))}>Remove</button>
          </summary>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div><label className={label}>Small top label (optional)</label><input className={input} value={s.eyebrow ?? ""} placeholder="e.g. Limited" onChange={(e) => upd(i, { eyebrow: e.target.value })} /></div>
            <div><label className={label}>Title shown on website</label><input className={input} value={s.title ?? ""} placeholder={s.name} onChange={(e) => upd(i, { title: e.target.value })} /></div>
            <div className="md:col-span-2"><label className={label}>Description (optional, can be long)</label>
              <textarea className={`${input} h-auto min-h-28 py-2`} value={s.description ?? ""} placeholder="Tell customers about this section…" onChange={(e) => upd(i, { description: e.target.value })} />
            </div>
            <div className="md:col-span-2"><label className={label}>Products in this section (tick to add)</label>
              <ProductPicker rows={rows} isIn={(p) => sectionOf(p) === s.name} onToggle={(p, on) => { setMsg(""); setMoves({ ...moves, [p.id]: on ? s.name : null }); }} />
            </div>
          </div>
        </details>
      ))}
      {msg && <p className="text-sm text-primary">{msg}</p>}
      {dirty && (
        <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
          <span className="flex-1 text-xs text-muted-foreground">You have unsaved changes.</span>
          <button type="button" disabled={busy} className="btn btn-ghost" onClick={discard}>Discard</button>
          <button type="button" disabled={busy} className="btn btn-primary" onClick={commit}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      )}
    </div>
  );
}

export function BannersTab() {
  const [list, setList] = useState<Banner[] | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    storeClient.from("store_settings").select("value").eq("key", "banners_json").maybeSingle().then(({ data }) => {
      const def = [toBanner("asset:crew")];
      try { setList(data?.value != null ? (JSON.parse(data.value) as (string | Banner)[]).map(toBanner) : def); } catch { setList(def); }
    });
  }, []);
  if (!list) return <p className="text-sm text-muted-foreground">Loading…</p>;
  // Changes are staged locally; the website only updates when "Save changes" is pressed.
  const stage = (next: Banner[]) => { setList(next); setDirty(true); setMsg(""); };
  const upd = (i: number, patch: Partial<Banner>) => stage(list.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const save = async () => { setBusy(true); const err = await writeSetting("banners_json", list); setMsg(err || "Saved — website updated."); if (!err) setDirty(false); setBusy(false); };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const added: Banner[] = [];
    for (const f of Array.from(files)) {
      const path = `banners/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${f.name.split(".").pop()}`;
      const up = await supabase.storage.from("product-images").upload(path, f, { contentType: f.type });
      if (up.error) { setMsg(up.error.message); continue; }
      const { data } = await supabase.storage.from("product-images").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (data?.signedUrl) added.push({ src: data.signedUrl, placement: "after-drops", titleSize: "l" });
    }
    setBusy(false);
    stage([...list, ...added]);
  };
  const move = (i: number, d: number) => { const n = [...list]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j]!, n[i]!]; stage(n); };
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Full-width photos on the homepage. Choose where each one appears and add a title and text over it. Photos in the same spot slide every 5 seconds.</p>
      <div className="flex flex-wrap items-center gap-3">
        <label className="btn btn-ghost inline-flex cursor-pointer">{busy ? "Uploading…" : "+ Add photos"}<input type="file" accept="image/*" multiple className="hidden" disabled={busy} onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} /></label>
        <button className="btn btn-primary disabled:opacity-50" disabled={busy || !dirty} onClick={save}>Save changes</button>
        {dirty && <span className="text-xs text-primary">Unsaved changes</span>}
      </div>
      {list.length === 0 && <p className="text-sm text-muted-foreground">No banners — none will show on the website after you save.</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {list.map((b, i) => (
          <div key={b.src + i} className="glass min-w-0 border border-border p-3">
            <div className="relative">
              <img src={resolveImage(b.src)} alt="" className="aspect-[2.7/1] w-full object-cover" />
              {(b.title || b.subtitle) && (
                <div className="banner-overlay absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
                  {b.title && <p className="font-display text-lg font-black uppercase leading-none">{b.title}</p>}
                  {b.subtitle && <p className="mt-1 text-[8px] font-semibold uppercase tracking-widest">{b.subtitle}</p>}
                </div>
              )}
            </div>
            <div className="mt-3 grid gap-3">
              <div><label className={label}>Where it shows</label>
                <select className={input} value={b.placement} onChange={(e) => upd(i, { placement: e.target.value as BannerPlacement })}>
                  {BANNER_PLACEMENTS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <div><label className={label}>Title over photo</label><input className={input} value={b.title ?? ""} placeholder="e.g. Take action" onChange={(e) => upd(i, { title: e.target.value })} /></div>
                <div><label className={label}>Title size</label>
                  <select className={input} value={b.titleSize ?? "l"} onChange={(e) => upd(i, { titleSize: e.target.value as BannerSize })}>
                    <option value="s">Small</option><option value="m">Medium</option><option value="l">Large</option><option value="xl">Extra large</option>
                  </select>
                </div>
              </div>
              <div><label className={label}>Text under the title</label><input className={input} value={b.subtitle ?? ""} placeholder="e.g. Do what you need to get what you want." onChange={(e) => upd(i, { subtitle: e.target.value })} /></div>
            </div>
            <div className="mt-3 flex gap-2">
              <button className="btn btn-ghost h-8 px-2 text-[10px]" onClick={() => move(i, -1)}>↑</button>
              <button className="btn btn-ghost h-8 px-2 text-[10px]" onClick={() => move(i, 1)}>↓</button>
              <button className="btn btn-ghost ml-auto h-8 px-3 text-[10px]" onClick={() => stage(list.filter((_, j) => j !== i))}>Remove</button>
            </div>
          </div>
        ))}
      </div>
      {msg && <p className="text-sm text-primary">{msg}</p>}
    </div>
  );
}

type Insta = { enabled: boolean; title: string; posts: { src: string; href?: string }[] };
export function InstagramTab() {
  const [g, setG] = useState<Insta | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { readSetting<Insta>("instagram_json", { enabled: true, title: "As seen on Instagram", posts: [] }).then(setG); }, []);
  if (!g) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const stage = (patch: Partial<Insta>) => { setG({ ...g, ...patch }); setMsg("Unsaved changes"); };
  const save = async () => { setBusy(true); setMsg((await writeSetting("instagram_json", g)) || "Saved — website updated."); setBusy(false); };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const added: Insta["posts"] = [];
    for (const f of Array.from(files)) {
      const path = `instagram/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${f.name.split(".").pop()}`;
      const up = await supabase.storage.from("product-images").upload(path, f, { contentType: f.type });
      if (up.error) { setMsg(up.error.message); continue; }
      const { data } = await supabase.storage.from("product-images").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (data?.signedUrl) added.push({ src: data.signedUrl });
    }
    setBusy(false);
    stage({ posts: [...g.posts, ...added] });
  };
  const updPost = (i: number, href: string) => stage({ posts: g.posts.map((p, j) => (j === i ? { ...p, href } : p)) });
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Photo row at the bottom of the homepage. Each photo can link to its Instagram post. To show or hide it, use the Sections tab.</p>
      <div className="flex flex-wrap items-center gap-4">
        <label className="btn btn-ghost inline-flex cursor-pointer">{busy ? "Uploading…" : "+ Add photos"}<input type="file" accept="image/*" multiple className="hidden" disabled={busy} onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} /></label>
        <button className="btn btn-primary disabled:opacity-50" disabled={busy} onClick={save}>Save changes</button>
      </div>
      <div><label className={label}>Title</label><input className={input} value={g.title} onChange={(e) => stage({ title: e.target.value })} /></div>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        {g.posts.map((p, i) => (
          <div key={p.src + i} className="border border-border p-2">
            <img src={p.src} alt="" className="aspect-square w-full object-cover" />
            <input className={`${input} mt-2 h-9 text-xs`} placeholder="Instagram post link (optional)" value={p.href ?? ""} onChange={(e) => updPost(i, e.target.value)} />
            <button className="btn btn-ghost mt-2 h-8 w-full text-[10px]" onClick={() => stage({ posts: g.posts.filter((_, j) => j !== i) })}>Remove</button>
          </div>
        ))}
      </div>
      {msg && <p className="text-sm text-primary">{msg}</p>}
    </div>
  );
}

/** Order in which Singles categories appear on the shop (first = top). */
export function CategoryOrderEditor() {
  const [list, setList] = useState<string[] | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    (async () => {
      const saved = await readSetting<string[]>("category_order_json", ["hoodie", "tee", "pants", "cap"]);
      const { data } = await supabase.from("products").select("category");
      const all = [...new Set([...saved, ...(data ?? []).map((r: { category: string }) => r.category).filter(Boolean)])];
      setList(all);
    })();
  }, []);
  if (!list) return null;
  const move = (i: number, d: number) => { const n = [...list]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j]!, n[i]!]; setList(n); setMsg(""); };
  return (
    <div className="mb-6 border border-border p-4">
      <p className="nav-link mb-3">Singles order on the shop</p>
      <ol className="space-y-2">
        {list.map((c, i) => (
          <li key={c} className="flex items-center gap-2 text-sm">
            <span className="w-6 text-muted-foreground">{i + 1}.</span>
            <span className="flex-1 font-semibold uppercase">{c}</span>
            <button className="btn btn-ghost h-8 px-3" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${c} up`}>↑</button>
            <button className="btn btn-ghost h-8 px-3" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${c} down`}>↓</button>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex items-center gap-3">
        <button className="btn btn-primary h-9 px-4" onClick={async () => setMsg((await writeSetting("category_order_json", list)) || "Saved.")}>Save order</button>
        {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
      </div>
    </div>
  );
}
